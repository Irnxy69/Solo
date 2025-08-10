import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { writeFile, mkdir } from 'fs/promises'
import { join } from 'path'
import { v4 as uuidv4 } from 'uuid'
import { legacyErrorResponse } from '@/lib/api-response'

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return legacyErrorResponse('未授权访问', 401)
    }

    const formData = await request.formData()
    const file = formData.get('file') as File
    const rawCategoryId = formData.get('categoryId') as string | null
    const tags = formData.get('tags') as string | null
    
    // 正确处理categoryId：确保空字符串转换为null
    const categoryId = rawCategoryId && rawCategoryId.trim() !== '' ? rawCategoryId.trim() : null
    
    console.log('Raw categoryId from formData:', rawCategoryId)
    console.log('Processed categoryId:', categoryId)

    if (!file) {
      return legacyErrorResponse('请选择要上传的文件', 400)
    }

    // 安全验证：检查文件名
    const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    if (sanitizedFileName !== file.name) {
      console.warn('File name contains unsafe characters:', file.name)
    }

    // 安全验证：允许的文件类型
    const allowedMimeTypes = [
      // 图片
      'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
      // 文档
      'application/pdf', 'text/plain', 'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      // 音频
      'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4',
      // 视频
      'video/mp4', 'video/mpeg', 'video/quicktime', 'video/x-msvideo',
      // 压缩文件
      'application/zip', 'application/x-rar-compressed', 'application/x-7z-compressed'
    ]

    if (!allowedMimeTypes.includes(file.type)) {
      return legacyErrorResponse(`不支持的文件类型: ${file.type}`, 400)
    }

    // 安全验证：检查文件扩展名
    const allowedExtensions = [
      'jpg', 'jpeg', 'png', 'gif', 'webp', 'svg',
      'pdf', 'txt', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
      'mp3', 'wav', 'ogg', 'm4a',
      'mp4', 'mpeg', 'mov', 'avi',
      'zip', 'rar', '7z'
    ]
    
    const fileExtension = file.name.split('.').pop()?.toLowerCase() || ''
    if (!allowedExtensions.includes(fileExtension)) {
      return legacyErrorResponse(`不支持的文件扩展名: .${fileExtension}`, 400)
    }

    // 检查文件大小 (根据文件类型设置不同限制)
    let maxSize = 10 * 1024 * 1024 // 默认 10MB
    
    if (file.type.startsWith('image/')) {
      maxSize = 5 * 1024 * 1024 // 图片 5MB
    } else if (file.type.startsWith('video/')) {
      maxSize = 50 * 1024 * 1024 // 视频 50MB
    } else if (file.type.startsWith('audio/')) {
      maxSize = 20 * 1024 * 1024 // 音频 20MB
    }
    
    if (file.size > maxSize) {
      const maxSizeMB = Math.round(maxSize / (1024 * 1024))
      return legacyErrorResponse(`文件大小不能超过 ${maxSizeMB}MB`, 400)
    }

    // 安全验证：检查文件内容（基础检查）
    const buffer = Buffer.from(await file.arrayBuffer())
    
    // 检查文件头部签名
    const fileSignatures = {
      'image/jpeg': [0xFF, 0xD8, 0xFF],
      'image/png': [0x89, 0x50, 0x4E, 0x47],
      'image/gif': [0x47, 0x49, 0x46],
      'application/pdf': [0x25, 0x50, 0x44, 0x46]
    }
    
    const signature = fileSignatures[file.type as keyof typeof fileSignatures]
    if (signature && buffer.length >= signature.length) {
      const fileHeader = Array.from(buffer.slice(0, signature.length))
      const signatureMatch = signature.every((byte, index) => fileHeader[index] === byte)
      
      if (!signatureMatch) {
        console.warn('File signature mismatch for type:', file.type)
        // 不阻止上传，只记录警告
      }
    }

    // 生成唯一文件名（使用验证过的扩展名）
    const uniqueFilename = `${uuidv4()}.${fileExtension}`
    
    // 创建上传目录
    const uploadDir = join(process.cwd(), 'uploads')
    try {
      await mkdir(uploadDir, { recursive: true })
    } catch (error) {
      // 目录已存在，忽略错误
    }

    // 验证categoryId（如果提供）
    if (categoryId !== null) {
      console.log('Validating categoryId:', categoryId, 'for user:', session.user.id)
      const category = await prisma.category.findFirst({
        where: {
          id: categoryId,
          userId: session.user.id
        }
      })
      
      if (!category) {
        console.log('Category not found or access denied for categoryId:', categoryId)
        return legacyErrorResponse('指定的分类不存在或无权访问', 400)
      }
      console.log('Category validation passed:', category.name)
    } else {
      console.log('No categoryId provided, will set to null')
    }

    // 保存文件
    const filePath = join(uploadDir, uniqueFilename)
    await writeFile(filePath, buffer)

    // 保存文件信息到数据库
    console.log('Creating file with categoryId:', categoryId)
    const savedFile = await prisma.file.create({
      data: {
        filename: uniqueFilename,
        originalName: file.name,
        path: `/uploads/${uniqueFilename}`,
        size: file.size,
        mimeType: file.type,
        userId: session.user.id,
        categoryId: categoryId
      }
    })
    console.log('File created successfully with ID:', savedFile.id)

    // 处理标签
    if (tags) {
      const tagNames = tags.split(',').map(tag => tag.trim()).filter(Boolean)
      
      for (const tagName of tagNames) {
        // 查找或创建标签
        let tag = await prisma.tag.findFirst({
          where: {
            name: tagName,
            userId: session.user.id
          }
        })

        if (!tag) {
          tag = await prisma.tag.create({
            data: {
              name: tagName,
              userId: session.user.id
            }
          })
        }

        // 关联文件和标签
        await prisma.fileTag.create({
          data: {
            fileId: savedFile.id,
            tagId: tag.id
          }
        })
      }
    }

    // 返回文件信息（包含标签）
    const fileWithTags = await prisma.file.findUnique({
      where: { id: savedFile.id },
      include: {
        category: true,
        tags: {
          include: {
            tag: true
          }
        }
      }
    })

    return NextResponse.json(
      {
        message: '文件上传成功',
        file: fileWithTags
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('File upload error:', error)
    return legacyErrorResponse('文件上传失败，请稍后重试', 500)
  }
}