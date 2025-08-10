import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { FileSyncService } from '@/lib/services/FileSyncService'
import { access, stat } from 'fs/promises'

interface RouteParams {
  params: {
    id: string
  }
}

// GET - 获取单个文件的同步状态和详细信息
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const fileId = params.id
    
    // 获取文件信息
    const file = await prisma.file.findFirst({
      where: {
        id: fileId,
        userId: session.user.id
      },
      include: {
        syncLogs: {
          orderBy: { createdAt: 'desc' },
          take: 10
        }
      }
    })

    if (!file) {
      return NextResponse.json(
        { error: '文件不存在或无权限访问' },
        { status: 404 }
      )
    }

    // 检测文件变更状态
    const syncService = FileSyncService.getInstance()
    let hasChanges = false
    let sourceFileInfo = null
    
    if (file.sourcePath) {
      try {
        hasChanges = await syncService.detectChanges(fileId)
        
        // 获取源文件信息
        const { stat, access } = await import('fs/promises')
        await access(file.sourcePath)
        const stats = await stat(file.sourcePath)
        const sourceHash = await syncService.calculateFileHash(file.sourcePath)
        
        sourceFileInfo = {
          size: stats.size,
          modifiedAt: stats.mtime.toISOString(),
          hash: sourceHash,
          exists: true
        }
      } catch (error: any) {
        sourceFileInfo = {
          exists: false,
          error: error.message
        }
      }
    }

    return NextResponse.json({
      file: {
        id: file.id,
        filename: file.filename,
        originalName: file.originalName,
        size: file.size,
        sourcePath: file.sourcePath,
        fileHash: file.fileHash,
        syncStatus: file.syncStatus,
        lastSyncAt: file.lastSyncAt?.toISOString() || null,
        sourceModifiedAt: file.sourceModifiedAt?.toISOString() || null,
        updatedAt: file.updatedAt.toISOString()
      },
      syncInfo: {
        hasChanges,
        sourceFileInfo,
        recentLogs: file.syncLogs.map(log => ({
          id: log.id,
          syncType: log.syncType,
          status: log.status,
          message: log.message,
          errorDetails: log.errorDetails,
          createdAt: log.createdAt.toISOString()
        }))
      }
    })
  } catch (error: any) {
    console.error('获取文件同步信息失败:', error)
    return NextResponse.json(
      { error: '获取文件同步信息失败' },
      { status: 500 }
    )
  }
}

// POST - 同步单个文件
export async function POST(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const fileId = params.id
    const body = await request.json()
    const { force = false, action = 'sync' } = body

    // 验证文件所有权
    const file = await prisma.file.findFirst({
      where: {
        id: fileId,
        userId: session.user.id
      }
    })

    if (!file) {
      return NextResponse.json(
        { error: '文件不存在或无权限访问' },
        { status: 404 }
      )
    }

    const syncService = FileSyncService.getInstance()
    
    if (action === 'detect') {
      // 仅检测变更
      try {
        const hasChanges = await syncService.detectChanges(fileId)
        return NextResponse.json({
          fileId,
          hasChanges,
          message: hasChanges ? '检测到文件变更' : '文件没有变更'
        })
      } catch (error: any) {
        return NextResponse.json(
          { error: `检测变更失败: ${error.message}` },
          { status: 500 }
        )
      }
    }

    if (action === 'sync') {
      // 执行同步
      const result = await syncService.syncFile(fileId, force)
      
      return NextResponse.json({
        fileId,
        result,
        message: result.message
      })
    }

    return NextResponse.json(
      { error: '不支持的操作类型' },
      { status: 400 }
    )
  } catch (error: any) {
    console.error('文件同步操作失败:', error)
    return NextResponse.json(
      { error: '文件同步操作失败' },
      { status: 500 }
    )
  }
}

// PUT - 更新文件的同步配置
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const fileId = params.id
    const body = await request.json()
    const { sourcePath, syncStatus } = body

    // 验证文件所有权
    const file = await prisma.file.findFirst({
      where: {
        id: fileId,
        userId: session.user.id
      }
    })

    if (!file) {
      return NextResponse.json(
        { error: '文件不存在或无权限访问' },
        { status: 404 }
      )
    }

    let updateData: any = {
      updatedAt: new Date()
    }

    // 更新源路径
    if (sourcePath !== undefined) {
      if (sourcePath) {
        // 验证源文件是否存在
        try {
          await access(sourcePath)
          
          const syncService = FileSyncService.getInstance()
          const fileHash = await syncService.calculateFileHash(sourcePath)
          const stats = await stat(sourcePath)
          
          updateData.sourcePath = sourcePath
          updateData.fileHash = fileHash
          updateData.sourceModifiedAt = stats.mtime
          updateData.syncStatus = 'pending'
        } catch (error: any) {
          return NextResponse.json(
            { error: `源文件不存在或无法访问: ${error.message}` },
            { status: 400 }
          )
        }
      } else {
        // 清除源路径
        updateData.sourcePath = null
        updateData.fileHash = null
        updateData.sourceModifiedAt = null
        updateData.syncStatus = 'no_source'
        updateData.lastSyncAt = null
      }
    }

    // 更新同步状态
    if (syncStatus && ['pending', 'synced', 'conflict', 'failed', 'no_source', 'source_deleted'].includes(syncStatus)) {
      updateData.syncStatus = syncStatus
    }

    const updatedFile = await prisma.file.update({
      where: { id: fileId },
      data: updateData
    })

    return NextResponse.json({
      message: '文件同步配置已更新',
      file: {
        id: updatedFile.id,
        filename: updatedFile.filename,
        sourcePath: updatedFile.sourcePath,
        syncStatus: updatedFile.syncStatus,
        lastSyncAt: updatedFile.lastSyncAt?.toISOString() || null,
        sourceModifiedAt: updatedFile.sourceModifiedAt?.toISOString() || null,
        updatedAt: updatedFile.updatedAt.toISOString()
      }
    })
  } catch (error: any) {
    console.error('更新文件同步配置失败:', error)
    return NextResponse.json(
      { error: '更新文件同步配置失败' },
      { status: 500 }
    )
  }
}

// DELETE - 移除文件的同步配置
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const fileId = params.id

    // 验证文件所有权
    const file = await prisma.file.findFirst({
      where: {
        id: fileId,
        userId: session.user.id
      }
    })

    if (!file) {
      return NextResponse.json(
        { error: '文件不存在或无权限访问' },
        { status: 404 }
      )
    }

    // 清除同步配置
    const updatedFile = await prisma.file.update({
      where: { id: fileId },
      data: {
        sourcePath: null,
        fileHash: null,
        sourceModifiedAt: null,
        syncStatus: 'no_source',
        lastSyncAt: null,
        updatedAt: new Date()
      }
    })

    // 删除相关的同步日志
    await prisma.syncLog.deleteMany({
      where: { fileId }
    })

    return NextResponse.json({
      message: '文件同步配置已移除',
      file: {
        id: updatedFile.id,
        filename: updatedFile.filename,
        syncStatus: updatedFile.syncStatus
      }
    })
  } catch (error: any) {
    console.error('移除文件同步配置失败:', error)
    return NextResponse.json(
      { error: '移除文件同步配置失败' },
      { status: 500 }
    )
  }
}