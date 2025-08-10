import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { categoryExportService } from '@/lib/services/CategoryExportService'
import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'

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
      include: {
        category: true
      }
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

    // 检查任务状态
    if (task.status !== 'completed') {
      return NextResponse.json(
        { 
          error: '文件尚未准备就绪',
          status: task.status,
          progress: task.progress
        },
        { status: 400 }
      )
    }

    // 获取文件路径
    const filePath = await categoryExportService.getExportFilePath(taskId)
    if (!filePath) {
      return NextResponse.json(
        { error: '导出文件不存在或已过期' },
        { status: 404 }
      )
    }

    // 检查文件是否存在
    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { error: '导出文件不存在' },
        { status: 404 }
      )
    }

    // 读取文件
    const fileBuffer = fs.readFileSync(filePath)
    const fileName = `${task.category.name}_导出_${new Date().toISOString().split('T')[0]}.zip`

    // 设置响应头
    const headers = new Headers()
    headers.set('Content-Type', 'application/zip')
    headers.set('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`)
    headers.set('Content-Length', fileBuffer.length.toString())
    headers.set('Cache-Control', 'no-cache, no-store, must-revalidate')
    headers.set('Pragma', 'no-cache')
    headers.set('Expires', '0')

    return new NextResponse(fileBuffer, {
      status: 200,
      headers
    })

  } catch (error) {
    console.error('Download export file error:', error)
    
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
      { error: '文件下载失败，请稍后重试' },
      { status: 500 }
    )
  }
}