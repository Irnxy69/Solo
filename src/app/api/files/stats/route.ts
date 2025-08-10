import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { legacyErrorResponse } from '@/lib/api-response'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return legacyErrorResponse('未授权访问', 401)
    }

    // 使用并行聚合查询优化性能
    const [total, images, documents, videos, audio] = await Promise.all([
      // 总文件数
      prisma.file.count({
        where: { userId: session.user.id }
      }),
      // 图片文件数
      prisma.file.count({
        where: {
          userId: session.user.id,
          mimeType: { startsWith: 'image/' }
        }
      }),
      // 文档文件数
      prisma.file.count({
        where: {
          userId: session.user.id,
          OR: [
            { mimeType: { contains: 'pdf' } },
            { mimeType: { contains: 'document' } },
            { mimeType: { contains: 'text' } },
            { mimeType: { contains: 'word' } },
            { mimeType: { contains: 'excel' } },
            { mimeType: { contains: 'powerpoint' } },
            { mimeType: { equals: 'application/pdf' } },
            { mimeType: { equals: 'text/plain' } }
          ]
        }
      }),
      // 视频文件数
      prisma.file.count({
        where: {
          userId: session.user.id,
          mimeType: { startsWith: 'video/' }
        }
      }),
      // 音频文件数
      prisma.file.count({
        where: {
          userId: session.user.id,
          mimeType: { startsWith: 'audio/' }
        }
      })
    ])

    // 计算其他类型文件数量
    const others = total - images - documents - videos - audio

    const stats = {
      total,
      images,
      documents,
      videos,
      audio,
      others: Math.max(0, others) // 确保不为负数
    }

    return NextResponse.json(stats)
  } catch (error) {
    console.error('Get file stats error:', error)
    return legacyErrorResponse('获取文件统计失败', 500)
  }
}