import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { categoryExportService } from '@/lib/services/CategoryExportService'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export async function GET(
  request: NextRequest,
  { params }: { params: { taskId: string } }
) {
  try {
    // 验证用户认证
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      )
    }

    const taskId = params.taskId
    if (!taskId) {
      return NextResponse.json(
        { error: '任务ID不能为空' },
        { status: 400 }
      )
    }

    // 验证任务是否属于当前用户
    const task = await prisma.exportTask.findUnique({
      where: { id: taskId },
      select: { userId: true }
    })

    if (!task) {
      return NextResponse.json(
        { error: '导出任务不存在' },
        { status: 404 }
      )
    }

    if (task.userId !== session.user.id) {
      return NextResponse.json(
        { error: '无权限访问此任务' },
        { status: 403 }
      )
    }

    // 获取任务状态
    const taskStatus = await categoryExportService.getTaskStatus(taskId)

    return NextResponse.json(taskStatus)

  } catch (error) {
    console.error('Get export status error:', error)
    
    if (error instanceof Error) {
      if (error.message.includes('导出任务不存在')) {
        return NextResponse.json(
          { error: error.message },
          { status: 404 }
        )
      }
      
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    return NextResponse.json(
      { error: '获取任务状态失败，请稍后重试' },
      { status: 500 }
    )
  }
}