import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { unlink } from 'fs/promises'
import { join } from 'path'
import { legacyErrorResponse } from '@/lib/api-response'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return legacyErrorResponse('未授权访问', 401)
    }

    const fileId = params.id

    // 获取文件详情
    const file = await prisma.file.findFirst({
      where: {
        id: fileId,
        userId: session.user.id
      },
      include: {
        category: true,
        tags: {
          include: {
            tag: true
          }
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    })

    if (!file) {
      return NextResponse.json(
        { error: '文件不存在或无权限访问' },
        { status: 404 }
      )
    }

    return NextResponse.json(file)
  } catch (error) {
    console.error('Get file detail error:', error)
    return NextResponse.json(
      { error: '获取文件详情失败' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      )
    }

    const fileId = params.id
    const body = await request.json()
    const { categoryId, tags } = body

    // 检查文件是否属于当前用户
    const file = await prisma.file.findFirst({
      where: {
        id: fileId,
        userId: session.user.id
      }
    })

    if (!file) {
      return NextResponse.json(
        { error: '文件不存在或无权限修改' },
        { status: 404 }
      )
    }

    // 更新文件信息
    const updatedFile = await prisma.file.update({
      where: { id: fileId },
      data: {
        categoryId: categoryId || null,
        updatedAt: new Date()
      },
      include: {
        category: true,
        tags: {
          include: {
            tag: true
          }
        }
      }
    })

    // 处理标签更新
    if (tags && Array.isArray(tags)) {
      // 删除现有标签关联
      await prisma.fileTag.deleteMany({
        where: { fileId }
      })

      // 添加新标签关联
      for (const tagName of tags) {
        if (tagName.trim()) {
          // 查找或创建标签
          let tag = await prisma.tag.findFirst({
            where: {
              name: tagName.trim(),
              userId: session.user.id
            }
          })

          if (!tag) {
            tag = await prisma.tag.create({
              data: {
                name: tagName.trim(),
                userId: session.user.id
              }
            })
          }

          // 创建文件标签关联
          await prisma.fileTag.create({
            data: {
              fileId,
              tagId: tag.id
            }
          })
        }
      }
    }

    return NextResponse.json(
      { message: '文件更新成功', file: updatedFile },
      { status: 200 }
    )
  } catch (error) {
    console.error('Update file error:', error)
    return NextResponse.json(
      { error: '更新文件失败' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      )
    }

    const fileId = params.id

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