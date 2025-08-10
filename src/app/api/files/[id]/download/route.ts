import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { readFile } from 'fs/promises'
import { join } from 'path'

export async function GET(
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

    // 获取文件信息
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

    try {
      // 读取文件
      const filePath = join(process.cwd(), file.path)
      const fileBuffer = await readFile(filePath)

      // 设置响应头
      const headers = new Headers()
      headers.set('Content-Type', file.mimeType)
      headers.set('Content-Disposition', `attachment; filename="${encodeURIComponent(file.originalName)}"`)
      headers.set('Content-Length', file.size.toString())

      return new NextResponse(new Uint8Array(fileBuffer), {
        status: 200,
        headers
      })
    } catch (fileError) {
      console.error('File read error:', fileError)
      return NextResponse.json(
        { error: '文件读取失败，文件可能已被删除' },
        { status: 404 }
      )
    }
  } catch (error) {
    console.error('Download file error:', error)
    return NextResponse.json(
      { error: '下载文件失败' },
      { status: 500 }
    )
  }
}