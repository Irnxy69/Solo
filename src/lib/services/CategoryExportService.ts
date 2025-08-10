import { PrismaClient } from '@prisma/client'
import archiver from 'archiver'
import fs from 'fs'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'

const prisma = new PrismaClient()

export interface ExportOptions {
  includeSubfolders?: boolean
  fileNameFormat?: 'original' | 'timestamp'
}

export interface ExportTaskStatus {
  taskId: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  progress: number
  currentFile?: string
  totalFiles: number
  processedFiles: number
  downloadUrl?: string
  error?: string
  fileSize?: number
}

export class CategoryExportService {
  private static instance: CategoryExportService
  private tempDir: string

  constructor() {
    this.tempDir = path.join(process.cwd(), 'temp', 'exports')
    this.ensureTempDir()
  }

  static getInstance(): CategoryExportService {
    if (!CategoryExportService.instance) {
      CategoryExportService.instance = new CategoryExportService()
    }
    return CategoryExportService.instance
  }

  private ensureTempDir(): void {
    if (!fs.existsSync(this.tempDir)) {
      fs.mkdirSync(this.tempDir, { recursive: true })
    }
  }

  /**
   * 创建导出任务
   */
  async createExportTask(
    userId: string,
    categoryId: string,
    options?: ExportOptions
  ): Promise<{ taskId: string; estimatedTime: number }> {
    // 验证用户权限
    const category = await prisma.category.findFirst({
      where: {
        id: categoryId,
        userId: userId
      },
      include: {
        files: true
      }
    })

    if (!category) {
      throw new Error('分类不存在或无权限访问')
    }

    // 检查文件数量限制
    const fileCount = category.files.length
    if (fileCount === 0) {
      throw new Error('该分类下没有文件可导出')
    }

    if (fileCount > 1000) {
      throw new Error('文件数量超过限制（最多1000个文件）')
    }

    // 计算总文件大小
    const totalSize = category.files.reduce((sum, file) => sum + file.size, 0)
    if (totalSize > 500 * 1024 * 1024) { // 500MB
      throw new Error('文件总大小超过限制（最多500MB）')
    }

    // 创建导出任务
    const taskId = uuidv4()
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24小时后过期

    await prisma.exportTask.create({
      data: {
        id: taskId,
        userId,
        categoryId,
        status: 'pending',
        totalFiles: fileCount,
        options: JSON.stringify(options || {}),
        expiresAt
      }
    })

    // 估算完成时间（每个文件约0.1秒）
    const estimatedTime = Math.max(fileCount * 0.1, 5)

    // 异步执行导出
    this.executeExport(taskId).catch(error => {
      console.error(`Export task ${taskId} failed:`, error)
      this.updateTaskStatus(taskId, 'failed', 0, undefined, error.message)
    })

    return { taskId, estimatedTime }
  }

  /**
   * 执行导出任务
   */
  private async executeExport(taskId: string): Promise<void> {
    const task = await prisma.exportTask.findUnique({
      where: { id: taskId },
      include: {
        category: {
          include: {
            files: true
          }
        }
      }
    })

    if (!task) {
      throw new Error('导出任务不存在')
    }

    await this.updateTaskStatus(taskId, 'processing', 0)

    try {
      const outputPath = path.join(this.tempDir, `${taskId}.zip`)
      await this.packFiles(task, outputPath)

      // 获取文件大小
      const stats = fs.statSync(outputPath)
      const fileSize = stats.size

      await prisma.exportTask.update({
        where: { id: taskId },
        data: {
          status: 'completed',
          progress: 100,
          filePath: outputPath,
          fileSize,
          completedAt: new Date()
        }
      })
    } catch (error) {
      await this.updateTaskStatus(taskId, 'failed', 0, undefined, error instanceof Error ? error.message : '未知错误')
      throw error
    }
  }

  /**
   * 打包文件
   */
  private async packFiles(task: any, outputPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const output = fs.createWriteStream(outputPath)
      const archive = archiver('zip', {
        zlib: { level: 9 } // 最高压缩级别
      })

      output.on('close', () => {
        console.log(`Archive created: ${archive.pointer()} total bytes`)
        resolve()
      })

      archive.on('error', (err) => {
        reject(err)
      })

      archive.pipe(output)

      const files = task.category.files
      const categoryName = task.category.name

      // 创建以分类名称命名的根文件夹
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        const filePath = path.join(process.cwd(), file.path)

        if (fs.existsSync(filePath)) {
          // 将文件添加到分类名称的文件夹中
          const archivePath = path.join(categoryName, file.originalName)
          archive.file(filePath, { name: archivePath })
        } else {
          console.warn(`File not found: ${filePath}`)
        }

        // 更新进度
        const progress = Math.round(((i + 1) / files.length) * 100)
        this.updateTaskStatus(task.id, 'processing', progress, file.originalName).catch(console.error)
      }

      archive.finalize()
    })
  }

  /**
   * 获取任务状态
   */
  async getTaskStatus(taskId: string): Promise<ExportTaskStatus> {
    const task = await prisma.exportTask.findUnique({
      where: { id: taskId }
    })

    if (!task) {
      throw new Error('导出任务不存在')
    }

    const result: ExportTaskStatus = {
      taskId: task.id,
      status: task.status as any,
      progress: task.progress,
      totalFiles: task.totalFiles,
      processedFiles: task.processedFiles,
      currentFile: task.currentFile || undefined,
      error: task.error || undefined,
      fileSize: task.fileSize || undefined
    }

    if (task.status === 'completed' && task.filePath) {
      result.downloadUrl = `/api/export/${taskId}/download`
    }

    return result
  }

  /**
   * 获取导出文件路径
   */
  async getExportFilePath(taskId: string): Promise<string | null> {
    const task = await prisma.exportTask.findUnique({
      where: { id: taskId }
    })

    if (!task || task.status !== 'completed' || !task.filePath) {
      return null
    }

    // 检查文件是否存在
    if (!fs.existsSync(task.filePath)) {
      return null
    }

    // 检查是否过期
    if (task.expiresAt && new Date() > task.expiresAt) {
      // 删除过期文件
      try {
        fs.unlinkSync(task.filePath)
      } catch (error) {
        console.error('Failed to delete expired file:', error)
      }
      return null
    }

    return task.filePath
  }

  /**
   * 清理过期任务
   */
  async cleanupExpiredTasks(): Promise<void> {
    const expiredTasks = await prisma.exportTask.findMany({
      where: {
        expiresAt: {
          lt: new Date()
        }
      }
    })

    for (const task of expiredTasks) {
      // 删除文件
      if (task.filePath && fs.existsSync(task.filePath)) {
        try {
          fs.unlinkSync(task.filePath)
        } catch (error) {
          console.error(`Failed to delete file ${task.filePath}:`, error)
        }
      }

      // 删除任务记录
      await prisma.exportTask.delete({
        where: { id: task.id }
      })
    }
  }

  /**
   * 更新任务状态
   */
  private async updateTaskStatus(
    taskId: string,
    status: 'pending' | 'processing' | 'completed' | 'failed',
    progress: number,
    currentFile?: string,
    error?: string
  ): Promise<void> {
    await prisma.exportTask.update({
      where: { id: taskId },
      data: {
        status,
        progress,
        processedFiles: Math.round((progress / 100) * (await this.getTotalFiles(taskId))),
        currentFile,
        error,
        updatedAt: new Date()
      }
    })
  }

  /**
   * 获取任务的总文件数
   */
  private async getTotalFiles(taskId: string): Promise<number> {
    const task = await prisma.exportTask.findUnique({
      where: { id: taskId },
      select: { totalFiles: true }
    })
    return task?.totalFiles || 0
  }
}

// 导出单例实例
export const categoryExportService = CategoryExportService.getInstance()