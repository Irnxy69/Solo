import { FSWatcher, watch } from 'chokidar'
import { createHash } from 'crypto'
import { readFile, stat, access, copyFile } from 'fs/promises'
import { join } from 'path'
import { prisma } from '@/lib/prisma'

export interface SyncResult {
  status: 'success' | 'failed' | 'conflict' | 'skipped'
  message: string
  conflictInfo?: {
    systemFileSize: number
    sourceFileSize: number
    systemModifiedAt: Date
    sourceModifiedAt: Date
    systemFileHash: string
    sourceFileHash: string
  }
}

export class FileSyncService {
  private static instance: FileSyncService
  private watchers: Map<string, FSWatcher> = new Map()
  private syncQueue: Map<string, Promise<SyncResult>> = new Map()

  static getInstance(): FileSyncService {
    if (!FileSyncService.instance) {
      FileSyncService.instance = new FileSyncService()
    }
    return FileSyncService.instance
  }

  // 计算文件哈希
  async calculateFileHash(filePath: string): Promise<string> {
    try {
      const buffer = await readFile(filePath)
      return createHash('sha256').update(buffer).digest('hex')
    } catch (error: any) {
      throw new Error(`无法计算文件哈希: ${error.message}`)
    }
  }

  // 检测文件变更
  async detectChanges(fileId: string): Promise<boolean> {
    const file = await prisma.file.findUnique({ where: { id: fileId } })
    if (!file || !file.sourcePath) return false

    try {
      // 检查源文件是否存在
      await access(file.sourcePath)
      
      // 获取源文件信息
      const sourceStats = await stat(file.sourcePath)
      const sourceHash = await this.calculateFileHash(file.sourcePath)
      
      // 比较哈希值和修改时间
      const hasChanged = 
        file.fileHash !== sourceHash ||
        file.sourceModifiedAt?.getTime() !== sourceStats.mtime.getTime()
      
      return hasChanged
    } catch (error: any) {
      console.error(`检测文件变更失败: ${error.message}`)
      return false
    }
  }

  // 同步单个文件
  async syncFile(fileId: string, force: boolean = false): Promise<SyncResult> {
    // 防止重复同步
    if (this.syncQueue.has(fileId)) {
      return await this.syncQueue.get(fileId)!
    }

    const syncPromise = this._performSync(fileId, force)
    this.syncQueue.set(fileId, syncPromise)
    
    try {
      const result = await syncPromise
      return result
    } finally {
      this.syncQueue.delete(fileId)
    }
  }

  private async _performSync(fileId: string, force: boolean): Promise<SyncResult> {
    const file = await prisma.file.findUnique({ where: { id: fileId } })
    if (!file) {
      return { status: 'failed', message: '文件不存在' }
    }

    if (!file.sourcePath) {
      return { status: 'skipped', message: '文件没有关联的源路径' }
    }

    try {
      // 检查源文件是否存在
      await access(file.sourcePath)
      
      // 获取源文件信息
      const sourceStats = await stat(file.sourcePath)
      const sourceHash = await this.calculateFileHash(file.sourcePath)
      
      // 检查是否有变更
      const hasChanged = await this.detectChanges(fileId)
      if (!hasChanged && !force) {
        return { status: 'skipped', message: '文件没有变更' }
      }

      // 检查冲突
      if (!force && file.lastSyncAt && file.updatedAt > file.lastSyncAt) {
        // 系统文件在上次同步后被修改过，可能存在冲突
        const systemHash = await this.calculateFileHash(
          join(process.cwd(), 'uploads', file.filename)
        )
        
        if (systemHash !== sourceHash) {
          return {
            status: 'conflict',
            message: '检测到文件冲突',
            conflictInfo: {
              systemFileSize: file.size,
              sourceFileSize: sourceStats.size,
              systemModifiedAt: file.updatedAt,
              sourceModifiedAt: sourceStats.mtime,
              systemFileHash: file.fileHash || '',
              sourceFileHash: sourceHash
            }
          }
        }
      }

      // 执行同步
      await copyFile(file.sourcePath, join(process.cwd(), 'uploads', file.filename))
      
      // 更新数据库记录
      await prisma.file.update({
        where: { id: fileId },
        data: {
          size: sourceStats.size,
          fileHash: sourceHash,
          sourceModifiedAt: sourceStats.mtime,
          lastSyncAt: new Date(),
          syncStatus: 'synced',
          updatedAt: new Date()
        }
      })

      // 记录同步日志
      await this._logSync(fileId, file.userId, 'manual', 'success', '文件同步成功')

      return { status: 'success', message: '文件同步成功' }
    } catch (error: any) {
      await this._logSync(fileId, file.userId, 'manual', 'failed', error.message)
      return { status: 'failed', message: `同步失败: ${error.message}` }
    }
  }

  // 批量同步文件
  async syncFiles(fileIds: string[], force: boolean = false): Promise<{ results: SyncResult[], summary: any }> {
    const results: SyncResult[] = []
    
    for (const fileId of fileIds) {
      const result = await this.syncFile(fileId, force)
      results.push(result)
    }

    const summary = {
      total: results.length,
      success: results.filter(r => r.status === 'success').length,
      failed: results.filter(r => r.status === 'failed').length,
      conflict: results.filter(r => r.status === 'conflict').length,
      skipped: results.filter(r => r.status === 'skipped').length
    }

    return { results, summary }
  }

  // 启动文件监控
  async startWatching(userId: string): Promise<void> {
    const settings = await prisma.syncSetting.findUnique({ where: { userId } })
    if (!settings?.autoSyncEnabled || !settings.monitoredPaths) return

    const paths = JSON.parse(settings.monitoredPaths) as string[]
    
    const watcher = watch(paths, {
      ignored: /(^|[\/\\])\../, // 忽略隐藏文件
      persistent: true,
      ignoreInitial: true
    })

    watcher.on('change', async (filePath) => {
      await this._handleFileChange(userId, filePath)
    })

    watcher.on('add', async (filePath) => {
      await this._handleFileAdd(userId, filePath)
    })

    watcher.on('unlink', async (filePath) => {
      await this._handleFileDelete(userId, filePath)
    })

    this.watchers.set(userId, watcher)
  }

  // 停止文件监控
  async stopWatching(userId: string): Promise<void> {
    const watcher = this.watchers.get(userId)
    if (watcher) {
      await watcher.close()
      this.watchers.delete(userId)
    }
  }

  // 获取同步状态
  async getSyncStatus(userId: string): Promise<any> {
    const files = await prisma.file.findMany({
      where: { userId },
      select: { syncStatus: true }
    })

    const totalFiles = files.length
    const syncedFiles = files.filter(f => f.syncStatus === 'synced').length
    const pendingFiles = files.filter(f => f.syncStatus === 'pending').length
    const conflictFiles = files.filter(f => f.syncStatus === 'conflict').length

    const lastSync = await prisma.file.findFirst({
      where: { userId, lastSyncAt: { not: null } },
      orderBy: { lastSyncAt: 'desc' },
      select: { lastSyncAt: true }
    })

    return {
      totalFiles,
      syncedFiles,
      pendingFiles,
      conflictFiles,
      lastSyncAt: lastSync?.lastSyncAt?.toISOString() || null,
      isRunning: this.syncQueue.size > 0
    }
  }

  private async _handleFileChange(userId: string, filePath: string): Promise<void> {
    // 查找对应的文件记录
    const file = await prisma.file.findFirst({
      where: { userId, sourcePath: filePath }
    })

    if (file) {
      // 自动同步文件
      await this.syncFile(file.id)
    }
  }

  private async _handleFileAdd(userId: string, filePath: string): Promise<void> {
    // 处理新文件添加逻辑
    console.log(`新文件添加: ${filePath}`)
  }

  private async _handleFileDelete(userId: string, filePath: string): Promise<void> {
    // 处理文件删除逻辑
    const file = await prisma.file.findFirst({
      where: { userId, sourcePath: filePath }
    })

    if (file) {
      await prisma.file.update({
        where: { id: file.id },
        data: { syncStatus: 'source_deleted' }
      })
    }
  }

  private async _logSync(
    fileId: string,
    userId: string,
    syncType: string,
    status: string,
    message: string,
    errorDetails?: any
  ): Promise<void> {
    await prisma.syncLog.create({
      data: {
        fileId,
        userId,
        syncType,
        status,
        message,
        errorDetails: errorDetails ? JSON.stringify(errorDetails) : null
      }
    })
  }
}