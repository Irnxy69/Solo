import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { unlink } from 'fs/promises'
import { join } from 'path'
import { legacyErrorResponse, legacySuccessResponse } from '@/lib/api-response'

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return legacyErrorResponse('未授权访问', 401)
    }

    const body = await request.json()
    const { fileIds } = body

    if (!fileIds || !Array.isArray(fileIds) || fileIds.length === 0) {
      return legacyErrorResponse('文件ID列表不能为空', 400)
    }

    // 限制批量删除数量
    if (fileIds.length > 50) {
      return legacyErrorResponse('一次最多只能删除50个文件', 400)
    }

    // 验证所有文件ID格式
    const invalidIds = fileIds.filter(id => typeof id !== 'string' || !id.trim())
    if (invalidIds.length > 0) {
      return legacyErrorResponse('包含无效的文件ID', 400)
    }

    // 获取用户拥有的文件
    const files = await prisma.file.findMany({
      where: {
        id: { in: fileIds },
        userId: session.user.id
      },
      select: {
        id: true,
        path: true,
        originalName: true
      }
    })

    if (files.length === 0) {
      return legacyErrorResponse('没有找到可删除的文件', 404)
    }

    // 记录找到的文件ID和未找到的文件ID
    const foundFileIds = files.map(f => f.id)
    const notFoundFileIds = fileIds.filter(id => !foundFileIds.includes(id))

    // 批量删除数据库记录
    const deleteResult = await prisma.file.deleteMany({
      where: {
        id: { in: foundFileIds },
        userId: session.user.id
      }
    })

    // 批量删除物理文件
    const physicalDeletionResults = await Promise.allSettled(
      files.map(async (file) => {
        try {
          const filePath = join(process.cwd(), file.path)
          await unlink(filePath)
          return { success: true, fileId: file.id, fileName: file.originalName }
        } catch (error) {
          console.warn(`Physical file deletion failed for ${file.originalName}:`, error)
          return { success: false, fileId: file.id, fileName: file.originalName, error }
        }
      })
    )

    // 统计删除结果
    const physicalDeletionSuccess = physicalDeletionResults.filter(
      result => result.status === 'fulfilled' && result.value.success
    ).length

    const physicalDeletionFailed = physicalDeletionResults.filter(
      result => result.status === 'fulfilled' && !result.value.success
    ).length

    // 构建响应消息
    let message = `成功删除 ${deleteResult.count} 个文件记录`
    
    if (physicalDeletionFailed > 0) {
      message += `，其中 ${physicalDeletionFailed} 个物理文件删除失败`
    }
    
    if (notFoundFileIds.length > 0) {
      message += `，${notFoundFileIds.length} 个文件不存在或无权限删除`
    }

    return NextResponse.json({
      message,
      details: {
        deletedCount: deleteResult.count,
        requestedCount: fileIds.length,
        physicalDeletionSuccess,
        physicalDeletionFailed,
        notFoundCount: notFoundFileIds.length,
        notFoundFileIds: notFoundFileIds.length > 0 ? notFoundFileIds : undefined
      }
    }, { status: 200 })

  } catch (error) {
    console.error('Batch delete files error:', error)
    return legacyErrorResponse('批量删除文件失败', 500)
  }
}