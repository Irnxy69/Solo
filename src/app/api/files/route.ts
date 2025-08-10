import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { unlink } from 'fs/promises'
import { join } from 'path'
import { errorResponse, legacyErrorResponse } from '@/lib/api-response'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return legacyErrorResponse('未授权访问', 401)
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search') || ''
    const categoryId = searchParams.get('categoryId')
    const mimeType = searchParams.get('mimeType')
    const type = searchParams.get('type') // 新增文件类型筛选参数
    const sortBy = searchParams.get('sortBy') || 'uploadedAt'
    const sortOrder = searchParams.get('sortOrder') || 'desc'

    const skip = (page - 1) * limit

    // 构建查询条件
    const where: any = {
      userId: session.user.id
    }

    if (search) {
      where.OR = [
        { originalName: { contains: search } },
        { filename: { contains: search } }
      ]
    }

    if (categoryId) {
      where.categoryId = categoryId
    }

    if (mimeType) {
      where.mimeType = { startsWith: mimeType }
    }

    // 根据文件类型筛选
    if (type) {
      switch (type) {
        case 'image':
          where.mimeType = { startsWith: 'image/' }
          break
        case 'document':
          where.mimeType = {
            in: [
              'application/pdf',
              'application/msword',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              'application/vnd.ms-excel',
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              'application/vnd.ms-powerpoint',
              'application/vnd.openxmlformats-officedocument.presentationml.presentation',
              'text/plain',
              'text/csv',
              'application/rtf'
            ]
          }
          break
        case 'video':
          where.mimeType = { startsWith: 'video/' }
          break
        case 'audio':
          where.mimeType = { startsWith: 'audio/' }
          break
        case 'other':
          where.mimeType = {
            not: {
              OR: [
                { startsWith: 'image/' },
                { startsWith: 'video/' },
                { startsWith: 'audio/' },
                {
                  in: [
                    'application/pdf',
                    'application/msword',
                    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    'application/vnd.ms-excel',
                    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    'application/vnd.ms-powerpoint',
                    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
                    'text/plain',
                    'text/csv',
                    'application/rtf'
                  ]
                }
              ]
            }
          }
          break
      }
    }

    // 并行执行查询以提高性能
    const [files, total] = await Promise.all([
      prisma.file.findMany({
        where,
        select: {
          id: true,
          filename: true,
          originalName: true,
          path: true,
          size: true,
          mimeType: true,
          uploadedAt: true,
          updatedAt: true,
          category: {
            select: {
              id: true,
              name: true,
              color: true
            }
          },
          tags: {
            select: {
              tag: {
                select: {
                  id: true,
                  name: true,
                  color: true
                }
              }
            }
          }
        },
        orderBy: sortBy === 'uploadedAt' ? { uploadedAt: sortOrder as 'asc' | 'desc' } :
                 sortBy === 'size' ? { size: sortOrder as 'asc' | 'desc' } :
                 sortBy === 'originalName' ? { originalName: sortOrder as 'asc' | 'desc' } :
                 { uploadedAt: sortOrder as 'asc' | 'desc' },
        skip,
        take: limit
      }),
      prisma.file.count({ where })
    ])

    return NextResponse.json({
      files,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    console.error('Get files error:', error)
    return NextResponse.json(
      { error: '获取文件列表失败' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const fileId = searchParams.get('id')

    if (!fileId) {
      return legacyErrorResponse('文件ID不能为空', 400)
    }

    // 检查文件是否属于当前用户
    const file = await prisma.file.findFirst({
      where: {
        id: fileId,
        userId: session.user.id
      }
    })

    if (!file) {
      return legacyErrorResponse('文件不存在或无权限删除', 404)
    }

    // 删除文件记录（级联删除相关的标签关联）
    await prisma.file.delete({
      where: { id: fileId }
    })

    // 删除物理文件
    try {
      const filePath = join(process.cwd(), file.path)
      await unlink(filePath)
    } catch (fileError) {
      console.warn('Physical file deletion failed:', fileError)
      // 不阻止数据库删除，只记录警告
    }

    return NextResponse.json(
      { message: '文件删除成功' },
      { status: 200 }
    )
  } catch (error) {
    console.error('Delete file error:', error)
    return legacyErrorResponse('删除文件失败', 500)
  }
}