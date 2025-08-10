import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { categoryExportService, ExportOptions } from '@/lib/services/CategoryExportService'

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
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

    const categoryId = params.id
    if (!categoryId) {
      return NextResponse.json(
        { error: '分类ID不能为空' },
        { status: 400 }
      )
    }

    // 解析请求体
    let options: ExportOptions = {}
    try {
      const body = await request.json()
      options = body.options || {}
    } catch (error) {
      // 如果没有请求体或解析失败，使用默认选项
    }

    // 验证导出选项
    if (options.fileNameFormat && !['original', 'timestamp'].includes(options.fileNameFormat)) {
      return NextResponse.json(
        { error: '无效的文件命名格式' },
        { status: 400 }
      )
    }

    // 创建导出任务
    const result = await categoryExportService.createExportTask(
      session.user.id,
      categoryId,
      options
    )

    return NextResponse.json({
      taskId: result.taskId,
      status: 'pending',
      estimatedTime: result.estimatedTime,
      message: '导出任务已创建，正在处理中...'
    })

  } catch (error) {
    console.error('Export API error:', error)
    
    if (error instanceof Error) {
      // 处理已知错误
      if (error.message.includes('分类不存在') || error.message.includes('无权限访问')) {
        return NextResponse.json(
          { error: error.message },
          { status: 404 }
        )
      }
      
      if (error.message.includes('没有文件') || 
          error.message.includes('文件数量超过限制') || 
          error.message.includes('文件总大小超过限制')) {
        return NextResponse.json(
          { error: error.message },
          { status: 400 }
        )
      }
      
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    return NextResponse.json(
      { error: '导出任务创建失败，请稍后重试' },
      { status: 500 }
    )
  }
}

// 获取分类导出历史（可选功能）
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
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

    const categoryId = params.id
    if (!categoryId) {
      return NextResponse.json(
        { error: '分类ID不能为空' },
        { status: 400 }
      )
    }

    // 这里可以添加获取该分类的导出历史记录的逻辑
    // 暂时返回空数组
    return NextResponse.json({
      exports: [],
      message: '暂无导出历史'
    })

  } catch (error) {
    console.error('Get export history error:', error)
    return NextResponse.json(
      { error: '获取导出历史失败' },
      { status: 500 }
    )
  }
}