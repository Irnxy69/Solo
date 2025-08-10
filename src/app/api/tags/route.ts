import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const createTagSchema = z.object({
  name: z.string().min(1, '标签名称不能为空').max(30, '标签名称不能超过30个字符')
})

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const search = searchParams.get('search') || ''

    const where: any = {
      userId: session.user.id
    }

    if (search) {
      where.name = {
        contains: search
      }
    }

    const tags = await prisma.tag.findMany({
      where,
      include: {
        _count: {
          select: {
            files: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    return NextResponse.json({ tags })
  } catch (error) {
    console.error('Get tags error:', error)
    return NextResponse.json(
      { error: '获取标签列表失败' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const validatedData = createTagSchema.parse(body)

    // 检查标签名称是否已存在
    const existingTag = await prisma.tag.findFirst({
      where: {
        name: validatedData.name,
        userId: session.user.id
      }
    })

    if (existingTag) {
      return NextResponse.json(
        { error: '标签名称已存在' },
        { status: 400 }
      )
    }

    const tag = await prisma.tag.create({
      data: {
        name: validatedData.name,
        userId: session.user.id
      }
    })

    return NextResponse.json(
      {
        message: '标签创建成功',
        tag
      },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }
    
    console.error('Create tag error:', error)
    return NextResponse.json(
      { error: '创建标签失败' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const tagId = searchParams.get('id')

    if (!tagId) {
      return NextResponse.json(
        { error: '标签ID不能为空' },
        { status: 400 }
      )
    }

    const body = await request.json()
    const validatedData = createTagSchema.parse(body)

    // 检查标签是否属于当前用户
    const tag = await prisma.tag.findFirst({
      where: {
        id: tagId,
        userId: session.user.id
      }
    })

    if (!tag) {
      return NextResponse.json(
        { error: '标签不存在或无权限修改' },
        { status: 404 }
      )
    }

    // 检查新名称是否与其他标签冲突
    if (validatedData.name !== tag.name) {
      const existingTag = await prisma.tag.findFirst({
        where: {
          name: validatedData.name,
          userId: session.user.id,
          id: { not: tagId }
        }
      })

      if (existingTag) {
        return NextResponse.json(
          { error: '标签名称已存在' },
          { status: 400 }
        )
      }
    }

    const updatedTag = await prisma.tag.update({
      where: { id: tagId },
      data: {
        name: validatedData.name
      }
    })

    return NextResponse.json(
      {
        message: '标签更新成功',
        tag: updatedTag
      },
      { status: 200 }
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }
    
    console.error('Update tag error:', error)
    return NextResponse.json(
      { error: '更新标签失败' },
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
    const tagId = searchParams.get('id')

    if (!tagId) {
      return NextResponse.json(
        { error: '标签ID不能为空' },
        { status: 400 }
      )
    }

    // 检查标签是否属于当前用户
    const tag = await prisma.tag.findFirst({
      where: {
        id: tagId,
        userId: session.user.id
      },
      include: {
        _count: {
          select: {
            files: true
          }
        }
      }
    })

    if (!tag) {
      return NextResponse.json(
        { error: '标签不存在或无权限删除' },
        { status: 404 }
      )
    }

    // 删除标签（会自动删除相关的文件标签关联）
    await prisma.tag.delete({
      where: { id: tagId }
    })

    return NextResponse.json(
      { message: '标签删除成功' },
      { status: 200 }
    )
  } catch (error) {
    console.error('Delete tag error:', error)
    return NextResponse.json(
      { error: '删除标签失败' },
      { status: 500 }
    )
  }
}