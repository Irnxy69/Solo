import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { readFile } from 'fs/promises'
import { join } from 'path'
import sharp from 'sharp'
import { errorResponse } from '@/lib/api-response'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return errorResponse('未授权访问', 401)
    }

    const fileId = params.id

    // 获取文件信息
    const file = await prisma.file.findFirst({
      where: {
        id: fileId,
        userId: session.user.id
      }
    })

    if (!file) {
      return errorResponse('文件不存在或无权限访问', 404)
    }

    // 只为图片文件生成预览
    if (!file.mimeType.startsWith('image/')) {
      return errorResponse('该文件类型不支持预览', 400)
    }

    try {
      const filePath = join(process.cwd(), file.path)
      const fileBuffer = await readFile(filePath)
      
      // 使用 sharp 生成缩略图
      const thumbnail = await sharp(fileBuffer)
        .resize(400, 400, { 
          fit: 'inside',
          withoutEnlargement: true 
        })
        .jpeg({ quality: 80 })
        .toBuffer()

      // 生成ETag用于缓存
      const etag = `"${file.id}-${file.updatedAt.getTime()}"`
      
      // 检查If-None-Match头
      const ifNoneMatch = request.headers.get('If-None-Match')
      if (ifNoneMatch === etag) {
        return new NextResponse(null, { status: 304 })
      }

      return new NextResponse(new Uint8Array(thumbnail), {
        status: 200,
        headers: {
          'Content-Type': 'image/jpeg',
          'Content-Length': thumbnail.length.toString(),
          'Cache-Control': 'public, max-age=31536000, immutable',
          'ETag': etag
        }
      })
    } catch (fileError) {
      console.error('File preview error:', fileError)
      return errorResponse('预览生成失败', 500)
    }
  } catch (error) {
    console.error('Preview file error:', error)
    return errorResponse('获取预览失败', 500)
  }
}