import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { legacyErrorResponse } from '@/lib/api-response'
import { z } from 'zod'
import path from 'path'
import fs from 'fs/promises'
import archiver from 'archiver'
import { v4 as uuidv4 } from 'uuid'

const exportByTypeSchema = z.object({
  fileType: z.enum(['images', 'documents', 'videos', 'audio', 'others']),
  options: z.object({
    fileNameFormat: z.enum(['original', 'timestamp']).optional().default('original')
  }).optional().default({ fileNameFormat: 'original' })
})

// 根据文件类型获取WHERE条件
function getWhereCondition(userId: string, fileType: string) {
  const baseCondition = { userId }
  
  switch (fileType) {
    case 'images':
      return {
        ...baseCondition,
        mimeType: { startsWith: 'image/' }
      }
    case 'documents':
      return {
        ...baseCondition,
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
    case 'videos':
      return {
        ...baseCondition,
        mimeType: { startsWith: 'video/' }
      }
    case 'audio':
      return {
        ...baseCondition,
        mimeType: { startsWith: 'audio/' }
      }
    case 'others':
      return {
        ...baseCondition,
        AND: [
          { mimeType: { not: { startsWith: 'image/' } } },
          { mimeType: { not: { startsWith: 'video/' } } },
          { mimeType: { not: { startsWith: 'audio/' } } },
          { mimeType: { not: { contains: 'pdf' } } },
          { mimeType: { not: { contains: 'document' } } },
          { mimeType: { not: { contains: 'text' } } },
          { mimeType: { not: { contains: 'word' } } },
          { mimeType: { not: { contains: 'excel' } } },
          { mimeType: { not: { contains: 'powerpoint' } } },
          { mimeType: { not: { equals: 'application/pdf' } } },
          { mimeType: { not: { equals: 'text/plain' } } }
        ]
      }
    default:
      throw new Error('不支持的文件类型')
  }
}

// 获取文件类型的中文名称
function getFileTypeName(fileType: string): string {
  const typeNames = {
    images: '图片',
    documents: '文档',
    videos: '视频',
    audio: '音频',
    others: '其他'
  }
  return typeNames[fileType as keyof typeof typeNames] || fileType
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return legacyErrorResponse('未授权访问', 401)
    }

    const body = await request.json()
    const validatedData = exportByTypeSchema.parse(body)
    const { fileType, options } = validatedData

    // 获取该类型的文件列表
    const whereCondition = getWhereCondition(session.user.id, fileType)
    const files = await prisma.file.findMany({
      where: whereCondition,
      orderBy: {
        uploadedAt: 'desc'
      }
    })

    if (files.length === 0) {
      return legacyErrorResponse(`没有找到${getFileTypeName(fileType)}文件`, 400)
    }

    // 创建导出任务
    const taskId = uuidv4()
    const exportTask = await prisma.exportTask.create({
      data: {
        id: taskId,
        userId: session.user.id,
        categoryId: `file-type-${fileType}`, // 使用虚拟分类ID
        status: 'pending',
        totalFiles: files.length,
        processedFiles: 0,
        options: JSON.stringify(options),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24小时后过期
      }
    })

    // 异步处理导出任务
    processExportTask(taskId, files, fileType, options).catch(error => {
      console.error('Export task processing error:', error)
      // 更新任务状态为失败
      prisma.exportTask.update({
        where: { id: taskId },
        data: {
          status: 'failed',
          error: error.message
        }
      }).catch(console.error)
    })

    return NextResponse.json({
      taskId,
      message: `${getFileTypeName(fileType)}文件导出任务已创建`
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return legacyErrorResponse(error.issues[0].message, 400)
    }
    
    console.error('Export by type error:', error)
    return legacyErrorResponse('创建导出任务失败', 500)
  }
}

// 异步处理导出任务
async function processExportTask(
  taskId: string,
  files: any[],
  fileType: string,
  options: any
) {
  try {
    // 更新任务状态为处理中
    await prisma.exportTask.update({
      where: { id: taskId },
      data: {
        status: 'processing',
        progress: 0
      }
    })

    // 创建临时目录
    const tempDir = path.join(process.cwd(), 'temp', 'exports')
    await fs.mkdir(tempDir, { recursive: true })

    const zipFileName = `${getFileTypeName(fileType)}_${new Date().toISOString().split('T')[0]}_${taskId.slice(0, 8)}.zip`
    const zipFilePath = path.join(tempDir, zipFileName)

    // 创建ZIP文件
    const output = require('fs').createWriteStream(zipFilePath)
    const archive = archiver('zip', { zlib: { level: 9 } })

    archive.pipe(output)

    let processedFiles = 0
    const totalFiles = files.length

    for (const file of files) {
      try {
        const filePath = path.join(process.cwd(), file.path)
        const fileExists = await fs.access(filePath).then(() => true).catch(() => false)
        
        if (fileExists) {
          let fileName = file.originalName
          if (options.fileNameFormat === 'timestamp') {
            const ext = path.extname(file.originalName)
            const name = path.basename(file.originalName, ext)
            fileName = `${name}_${file.uploadedAt.toISOString().replace(/[:.]/g, '-')}${ext}`
          }
          
          archive.file(filePath, { name: fileName })
        }
        
        processedFiles++
        const progress = Math.round((processedFiles / totalFiles) * 100)
        
        // 更新进度
        await prisma.exportTask.update({
          where: { id: taskId },
          data: {
            processedFiles,
            progress,
            currentFile: file.originalName
          }
        })
      } catch (fileError) {
        console.error(`Error processing file ${file.originalName}:`, fileError)
        // 继续处理其他文件
      }
    }

    // 完成压缩
    await new Promise((resolve, reject) => {
      output.on('close', resolve)
      archive.on('error', reject)
      archive.finalize()
    })

    // 获取文件大小
    const stats = await fs.stat(zipFilePath)
    const fileSize = stats.size

    // 更新任务状态为完成
    await prisma.exportTask.update({
      where: { id: taskId },
      data: {
        status: 'completed',
        progress: 100,
        processedFiles: totalFiles,
        filePath: zipFilePath,
        fileSize,
        completedAt: new Date(),
        currentFile: null
      }
    })
  } catch (error) {
    console.error('Export task processing error:', error)
    
    // 更新任务状态为失败
    await prisma.exportTask.update({
      where: { id: taskId },
      data: {
        status: 'failed',
        error: error instanceof Error ? error.message : '导出过程中发生未知错误'
      }
    })
  }
}