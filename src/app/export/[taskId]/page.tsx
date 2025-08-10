'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useParams } from 'next/navigation'
import { Download, CheckCircle, XCircle, Clock, FileText, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface ExportTaskStatus {
  taskId: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  progress: number
  currentFile?: string
  totalFiles: number
  processedFiles: number
  downloadUrl?: string
  error?: string
  fileSize?: number
}

export default function ExportProgressPage() {
  const { data: session, status: sessionStatus } = useSession()
  const router = useRouter()
  const params = useParams()
  const taskId = params.taskId as string
  
  const [taskStatus, setTaskStatus] = useState<ExportTaskStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)

  const fetchTaskStatus = useCallback(async () => {
    try {
      const response = await fetch(`/api/export/${taskId}/status`)
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || '获取任务状态失败')
      }
      
      const data = await response.json()
      setTaskStatus(data)
      setError(null)
      
      // 如果任务完成或失败，停止轮询
      if (data.status === 'completed' || data.status === 'failed') {
        return false // 返回 false 表示停止轮询
      }
      
      return true // 返回 true 表示继续轮询
    } catch (error) {
      console.error('Fetch task status error:', error)
      setError(error instanceof Error ? error.message : '获取任务状态失败')
      return false
    }
  }, [taskId])

  useEffect(() => {
    if (!session || !taskId) return

    let intervalId: NodeJS.Timeout
    
    const startPolling = async () => {
      setLoading(true)
      
      // 立即获取一次状态
      const shouldContinue = await fetchTaskStatus()
      setLoading(false)
      
      if (shouldContinue) {
        // 如果需要继续轮询，设置定时器
        intervalId = setInterval(async () => {
          const shouldContinue = await fetchTaskStatus()
          if (!shouldContinue) {
            clearInterval(intervalId)
          }
        }, 2000) // 每2秒轮询一次
      }
    }

    startPolling()

    return () => {
      if (intervalId) {
        clearInterval(intervalId)
      }
    }
  }, [session, taskId, fetchTaskStatus])

  // 检查登录状态
  if (sessionStatus === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!session) {
    router.push('/auth/signin')
    return null
  }

  const handleDownload = async () => {
    if (!taskStatus?.downloadUrl) return
    
    setDownloading(true)
    
    try {
      const response = await fetch(`/api/export/${taskId}/download`)
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || '下载失败')
      }
      
      // 获取文件名
      const contentDisposition = response.headers.get('Content-Disposition')
      let filename = 'export.zip'
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="(.+)"/)
        if (filenameMatch) {
          filename = decodeURIComponent(filenameMatch[1])
        }
      }
      
      // 创建下载链接
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      
    } catch (error) {
      console.error('Download error:', error)
      alert(error instanceof Error ? error.message : '下载失败，请稍后重试')
    } finally {
      setDownloading(false)
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const getStatusIcon = () => {
    if (!taskStatus) return null
    
    switch (taskStatus.status) {
      case 'pending':
        return <Clock className="h-8 w-8 text-yellow-500" />
      case 'processing':
        return (
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        )
      case 'completed':
        return <CheckCircle className="h-8 w-8 text-green-500" />
      case 'failed':
        return <XCircle className="h-8 w-8 text-red-500" />
      default:
        return null
    }
  }

  const getStatusText = () => {
    if (!taskStatus) return '加载中...'
    
    switch (taskStatus.status) {
      case 'pending':
        return '等待处理中...'
      case 'processing':
        return '正在打包文件...'
      case 'completed':
        return '导出完成！'
      case 'failed':
        return '导出失败'
      default:
        return '未知状态'
    }
  }

  if (loading && !taskStatus) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">正在获取导出状态...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-gray-900 mb-4">获取导出状态失败</h1>
            <p className="text-gray-600 mb-6">{error}</p>
            <div className="space-x-4">
              <Button onClick={() => router.push('/categories')}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                返回分类管理
              </Button>
              <Button variant="outline" onClick={() => window.location.reload()}>
                重新加载
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 返回按钮 */}
        <div className="mb-6">
          <Button
            variant="outline"
            onClick={() => router.push('/categories')}
            className="flex items-center"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            返回分类管理
          </Button>
        </div>

        {/* 导出状态卡片 */}
        <div className="bg-white rounded-lg shadow-sm p-8">
          <div className="text-center mb-8">
            <div className="flex justify-center mb-4">
              {getStatusIcon()}
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              {getStatusText()}
            </h1>
            <p className="text-gray-600">
              任务ID: {taskId}
            </p>
          </div>

          {taskStatus && (
            <div className="space-y-6">
              {/* 进度条 */}
              <div>
                <div className="flex justify-between text-sm text-gray-600 mb-2">
                  <span>导出进度</span>
                  <span>{taskStatus.progress}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${taskStatus.progress}%` }}
                  ></div>
                </div>
              </div>

              {/* 文件处理信息 */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 mb-1">总文件数</div>
                  <div className="text-lg font-semibold text-gray-900">
                    {taskStatus.totalFiles}
                  </div>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 mb-1">已处理</div>
                  <div className="text-lg font-semibold text-gray-900">
                    {taskStatus.processedFiles}
                  </div>
                </div>
              </div>

              {/* 当前处理的文件 */}
              {taskStatus.currentFile && taskStatus.status === 'processing' && (
                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="flex items-center text-blue-800">
                    <FileText className="h-4 w-4 mr-2" />
                    <span className="text-sm font-medium">正在处理:</span>
                  </div>
                  <div className="text-blue-900 mt-1 truncate">
                    {taskStatus.currentFile}
                  </div>
                </div>
              )}

              {/* 错误信息 */}
              {taskStatus.error && (
                <div className="bg-red-50 rounded-lg p-4">
                  <div className="text-red-800 font-medium mb-1">错误信息:</div>
                  <div className="text-red-700">{taskStatus.error}</div>
                </div>
              )}

              {/* 下载区域 */}
              {taskStatus.status === 'completed' && taskStatus.downloadUrl && (
                <div className="bg-green-50 rounded-lg p-6 text-center">
                  <CheckCircle className="h-8 w-8 text-green-500 mx-auto mb-3" />
                  <h3 className="text-lg font-medium text-green-800 mb-2">
                    导出完成！
                  </h3>
                  {taskStatus.fileSize && (
                    <p className="text-green-700 mb-4">
                      文件大小: {formatFileSize(taskStatus.fileSize)}
                    </p>
                  )}
                  <Button
                    onClick={handleDownload}
                    disabled={downloading}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    {downloading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        下载中...
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4 mr-2" />
                        下载文件
                      </>
                    )}
                  </Button>
                  <p className="text-xs text-green-600 mt-2">
                    下载链接将在24小时后失效
                  </p>
                </div>
              )}

              {/* 失败时的重试选项 */}
              {taskStatus.status === 'failed' && (
                <div className="text-center">
                  <Button
                    variant="outline"
                    onClick={() => router.push('/categories')}
                  >
                    返回重新导出
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}