import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { FileSyncService } from '@/lib/services/FileSyncService'

// GET - 获取同步状态概览
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const detailed = searchParams.get('detailed') === 'true'

    // 获取基本统计信息
    const [totalFiles, syncedFiles, pendingFiles, conflictFiles, failedFiles, noSourceFiles] = await Promise.all([
      prisma.file.count({ where: { userId: session.user.id } }),
      prisma.file.count({ where: { userId: session.user.id, syncStatus: 'synced' } }),
      prisma.file.count({ where: { userId: session.user.id, syncStatus: 'pending' } }),
      prisma.file.count({ where: { userId: session.user.id, syncStatus: 'conflict' } }),
      prisma.file.count({ where: { userId: session.user.id, syncStatus: 'failed' } }),
      prisma.file.count({ where: { userId: session.user.id, syncStatus: 'no_source' } })
    ])

    // 获取最近的同步时间
    const lastSyncFile = await prisma.file.findFirst({
      where: { 
        userId: session.user.id, 
        lastSyncAt: { not: null } 
      },
      orderBy: { lastSyncAt: 'desc' },
      select: { lastSyncAt: true }
    })

    // 获取同步设置
    const syncSettings = await prisma.syncSetting.findUnique({
      where: { userId: session.user.id }
    })

    // 获取最近的同步日志统计
    const recentLogsStats = await prisma.syncLog.groupBy({
      by: ['status'],
      where: {
        userId: session.user.id,
        createdAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // 最近24小时
        }
      },
      _count: {
        status: true
      }
    })

    const recentStats = {
      success: 0,
      failed: 0,
      conflict: 0,
      skipped: 0
    }

    recentLogsStats.forEach(stat => {
      if (stat.status in recentStats) {
        recentStats[stat.status as keyof typeof recentStats] = stat._count.status
      }
    })

    // 使用FileSyncService获取运行时状态
    const syncService = FileSyncService.getInstance()
    const runtimeStatus = await syncService.getSyncStatus(session.user.id)

    const basicStatus = {
      overview: {
        totalFiles,
        syncedFiles,
        pendingFiles,
        conflictFiles,
        failedFiles,
        noSourceFiles,
        syncedPercentage: totalFiles > 0 ? Math.round((syncedFiles / totalFiles) * 100) : 0
      },
      lastSync: {
        lastSyncAt: lastSyncFile?.lastSyncAt?.toISOString() || null,
        timeSinceLastSync: lastSyncFile?.lastSyncAt 
          ? Date.now() - lastSyncFile.lastSyncAt.getTime()
          : null
      },
      settings: {
        autoSyncEnabled: syncSettings?.autoSyncEnabled || false,
        syncFrequency: syncSettings?.syncFrequency || 300,
        conflictStrategy: syncSettings?.conflictStrategy || 'manual',
        monitoredPathsCount: syncSettings?.monitoredPaths 
          ? JSON.parse(syncSettings.monitoredPaths).length 
          : 0
      },
      runtime: {
        isRunning: runtimeStatus.isRunning,
        queueSize: runtimeStatus.isRunning ? 1 : 0 // 简化的队列大小
      },
      recent24h: recentStats
    }

    if (!detailed) {
      return NextResponse.json(basicStatus)
    }

    // 详细信息
    const [recentLogs, filesNeedingSync, conflictFilesList] = await Promise.all([
      // 最近的同步日志
      prisma.syncLog.findMany({
        where: { userId: session.user.id },
        include: {
          file: {
            select: {
              id: true,
              filename: true,
              originalName: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 10
      }),
      // 需要同步的文件
      prisma.file.findMany({
        where: {
          userId: session.user.id,
          syncStatus: { in: ['pending', 'failed'] },
          sourcePath: { not: null }
        },
        select: {
          id: true,
          filename: true,
          originalName: true,
          syncStatus: true,
          lastSyncAt: true,
          sourceModifiedAt: true
        },
        orderBy: { updatedAt: 'desc' },
        take: 20
      }),
      // 冲突文件
      prisma.file.findMany({
        where: {
          userId: session.user.id,
          syncStatus: 'conflict'
        },
        select: {
          id: true,
          filename: true,
          originalName: true,
          size: true,
          lastSyncAt: true,
          sourceModifiedAt: true,
          updatedAt: true
        },
        orderBy: { updatedAt: 'desc' }
      })
    ])

    const detailedStatus = {
      ...basicStatus,
      details: {
        recentLogs: recentLogs.map(log => ({
          id: log.id,
          fileId: log.fileId,
          fileName: log.file?.filename || 'Unknown',
          syncType: log.syncType,
          status: log.status,
          message: log.message,
          createdAt: log.createdAt.toISOString()
        })),
        filesNeedingSync: filesNeedingSync.map(file => ({
          id: file.id,
          filename: file.filename,
          originalName: file.originalName,
          syncStatus: file.syncStatus,
          lastSyncAt: file.lastSyncAt?.toISOString() || null,
          sourceModifiedAt: file.sourceModifiedAt?.toISOString() || null
        })),
        conflictFiles: conflictFilesList.map(file => ({
          id: file.id,
          filename: file.filename,
          originalName: file.originalName,
          size: file.size,
          lastSyncAt: file.lastSyncAt?.toISOString() || null,
          sourceModifiedAt: file.sourceModifiedAt?.toISOString() || null,
          systemModifiedAt: file.updatedAt.toISOString()
        })),
        monitoredPaths: syncSettings?.monitoredPaths 
          ? JSON.parse(syncSettings.monitoredPaths) 
          : []
      }
    }

    return NextResponse.json(detailedStatus)
  } catch (error: any) {
    console.error('获取同步状态失败:', error)
    return NextResponse.json(
      { error: '获取同步状态失败' },
      { status: 500 }
    )
  }
}

// POST - 执行同步操作
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const body = await request.json()
    const { action, fileIds, force = false } = body

    const syncService = FileSyncService.getInstance()

    switch (action) {
      case 'sync_all_pending': {
        // 同步所有待同步的文件
        const pendingFiles = await prisma.file.findMany({
          where: {
            userId: session.user.id,
            syncStatus: 'pending',
            sourcePath: { not: null }
          },
          select: { id: true }
        })

        if (pendingFiles.length === 0) {
          return NextResponse.json({
            message: '没有待同步的文件',
            results: [],
            summary: { total: 0, success: 0, failed: 0, conflict: 0, skipped: 0 }
          })
        }

        const fileIds = pendingFiles.map(f => f.id)
        const { results, summary } = await syncService.syncFiles(fileIds, force)

        return NextResponse.json({
          message: `批量同步完成: 成功 ${summary.success}, 失败 ${summary.failed}, 冲突 ${summary.conflict}, 跳过 ${summary.skipped}`,
          results,
          summary
        })
      }

      case 'sync_specific': {
        // 同步指定文件
        if (!fileIds || !Array.isArray(fileIds) || fileIds.length === 0) {
          return NextResponse.json(
            { error: '必须提供要同步的文件ID数组' },
            { status: 400 }
          )
        }

        // 验证文件所有权
        const files = await prisma.file.findMany({
          where: {
            id: { in: fileIds },
            userId: session.user.id
          },
          select: { id: true }
        })

        if (files.length !== fileIds.length) {
          return NextResponse.json(
            { error: '部分文件不存在或无权限访问' },
            { status: 403 }
          )
        }

        const { results, summary } = await syncService.syncFiles(fileIds, force)

        return NextResponse.json({
          message: `同步完成: 成功 ${summary.success}, 失败 ${summary.failed}, 冲突 ${summary.conflict}, 跳过 ${summary.skipped}`,
          results,
          summary
        })
      }

      case 'start_monitoring': {
        // 启动文件监控
        await syncService.startWatching(session.user.id)
        return NextResponse.json({
          message: '文件监控已启动'
        })
      }

      case 'stop_monitoring': {
        // 停止文件监控
        await syncService.stopWatching(session.user.id)
        return NextResponse.json({
          message: '文件监控已停止'
        })
      }

      case 'detect_changes': {
        // 检测所有文件的变更
        const files = await prisma.file.findMany({
          where: {
            userId: session.user.id,
            sourcePath: { not: null }
          },
          select: { id: true, filename: true }
        })

        const changeResults = await Promise.all(
          files.map(async (file) => {
            try {
              const hasChanges = await syncService.detectChanges(file.id)
              return { fileId: file.id, filename: file.filename, hasChanges, error: null }
            } catch (error: any) {
              return { fileId: file.id, filename: file.filename, hasChanges: false, error: error.message }
            }
          })
        )

        const changedFiles = changeResults.filter(r => r.hasChanges)

        return NextResponse.json({
          message: `检测完成，发现 ${changedFiles.length} 个文件有变更`,
          totalFiles: files.length,
          changedFiles: changedFiles.length,
          results: changeResults
        })
      }

      default:
        return NextResponse.json(
          { error: '不支持的操作类型' },
          { status: 400 }
        )
    }
  } catch (error: any) {
    console.error('执行同步操作失败:', error)
    return NextResponse.json(
      { error: '执行同步操作失败' },
      { status: 500 }
    )
  }
}