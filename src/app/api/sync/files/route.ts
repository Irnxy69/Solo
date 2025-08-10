import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { FileSyncService } from '@/lib/services/FileSyncService'
import { access, stat } from 'fs/promises'

// GET - 获取用户文件的同步状态
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const fileId = searchParams.get('fileId')
    const status = searchParams.get('status')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const offset = (page - 1) * limit

    let whereClause: any = { userId: session.user.id }
    
    if (fileId) {
      whereClause.id = fileId
    }
    
    if (status) {
      whereClause.syncStatus = status
    }

    const [files, total] = await Promise.all([
      prisma.file.findMany({
        where: whereClause,
        select: {
          id: true,
          filename: true,
          originalName: true,
          size: true,
          sourcePath: true,
          fileHash: true,
          syncStatus: true,
          lastSyncAt: true,
          sourceModifiedAt: true,
          updatedAt: true
        },
        orderBy: { updatedAt: 'desc' },
        skip: offset,
        take: limit
      }),
      prisma.file.count({ where: whereClause })
    ])

    // 检测文件变更状态
    const syncService = FileSyncService.getInstance()
    const filesWithChangeStatus = await Promise.all(
      files.map(async (file) => {
        let hasChanges = false
        if (file.sourcePath) {
          try {
            hasChanges = await syncService.detectChanges(file.id)
          } catch (error) {
            console.error(`检测文件 ${file.id} 变更失败:`, error)
          }
        }
        
        return {
          ...file,
          hasChanges,
          lastSyncAt: file.lastSyncAt?.toISOString() || null,
          sourceModifiedAt: file.sourceModifiedAt?.toISOString() || null,
          updatedAt: file.updatedAt.toISOString()
        }
      })
    )

    return NextResponse.json({
      files: filesWithChangeStatus,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })
  } catch (error: any) {
    console.error('获取文件同步状态失败:', error)
    return NextResponse.json(
      { error: '获取文件同步状态失败' },
      { status: 500 }
    )
  }
}

// POST - 同步文件
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const body = await request.json()
    const { fileIds, force = false, action } = body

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
      select: { id: true, filename: true, sourcePath: true }
    })

    if (files.length !== fileIds.length) {
      return NextResponse.json(
        { error: '部分文件不存在或无权限访问' },
        { status: 403 }
      )
    }

    const syncService = FileSyncService.getInstance()
    
    if (action === 'detect') {
      // 仅检测变更，不执行同步
      const changeResults = await Promise.all(
        fileIds.map(async (fileId) => {
          try {
            const hasChanges = await syncService.detectChanges(fileId)
            return { fileId, hasChanges, error: null }
          } catch (error: any) {
            return { fileId, hasChanges: false, error: error.message }
          }
        })
      )
      
      return NextResponse.json({
        action: 'detect',
        results: changeResults
      })
    }

    // 执行同步
    const { results, summary } = await syncService.syncFiles(fileIds, force)
    
    return NextResponse.json({
      action: 'sync',
      results,
      summary,
      message: `同步完成: 成功 ${summary.success}, 失败 ${summary.failed}, 冲突 ${summary.conflict}, 跳过 ${summary.skipped}`
    })
  } catch (error: any) {
    console.error('文件同步失败:', error)
    return NextResponse.json(
      { error: '文件同步失败' },
      { status: 500 }
    )
  }
}

// PUT - 更新文件的源路径
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const body = await request.json()
    const { fileId, sourcePath } = body

    if (!fileId) {
      return NextResponse.json(
        { error: '必须提供文件ID' },
        { status: 400 }
      )
    }

    if (!sourcePath) {
      return NextResponse.json(
        { error: '必须提供源文件路径' },
        { status: 400 }
      )
    }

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

    // 验证源文件是否存在
      const syncService = FileSyncService.getInstance()
      try {
        await access(sourcePath)
      
      // 计算文件哈希
        const fileHash = await syncService.calculateFileHash(sourcePath)
        const stats = await stat(sourcePath)
      
      // 更新文件记录
      const updatedFile = await prisma.file.update({
        where: { id: fileId },
        data: {
          sourcePath,
          fileHash,
          sourceModifiedAt: stats.mtime,
          syncStatus: 'pending',
          updatedAt: new Date()
        }
      })

      return NextResponse.json({
        message: '源文件路径已更新',
        file: {
          id: updatedFile.id,
          filename: updatedFile.filename,
          sourcePath: updatedFile.sourcePath,
          syncStatus: updatedFile.syncStatus,
          sourceModifiedAt: updatedFile.sourceModifiedAt?.toISOString()
        }
      })
    } catch (error: any) {
      return NextResponse.json(
        { error: `源文件不存在或无法访问: ${error.message}` },
        { status: 400 }
      )
    }
  } catch (error: any) {
    console.error('更新源文件路径失败:', error)
    return NextResponse.json(
      { error: '更新源文件路径失败' },
      { status: 500 }
    )
  }
}