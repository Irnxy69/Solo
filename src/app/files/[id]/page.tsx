'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { 
  ArrowLeft, 
  Download, 
  Edit, 
  Trash2, 
  FileText, 
  Image as ImageIcon, 
  Video, 
  Music, 
  Calendar,
  User,
  HardDrive,
  Tag,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  FolderOpen,
  Link as LinkIcon
} from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface FileDetail {
  id: string
  filename: string
  originalName: string
  path: string
  size: number
  mimeType: string
  uploadedAt: string
  updatedAt: string
  // 同步相关字段
  sourcePath?: string
  fileHash?: string
  syncStatus?: string
  lastSyncAt?: string
  sourceModifiedAt?: string
  category?: {
    id: string
    name: string
    color: string
  }
  tags: {
    tag: {
      id: string
      name: string
      color: string
    }
  }[]
  user: {
    id: string
    name: string
    email: string
  }
}

interface SyncLog {
  id: string
  syncType: string
  status: string
  message: string
  createdAt: string
}

export default function FileDetailPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const params = useParams()
  const fileId = params.id as string
  
  const [file, setFile] = useState<FileDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(false)
  const [editing, setEditing] = useState(false)
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [categories, setCategories] = useState<any[]>([])
  const [tags, setTags] = useState<any[]>([])
  const [editForm, setEditForm] = useState({
    originalName: '',
    categoryId: '',
    tags: [] as string[]
  })
  // 同步相关状态
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([])
  const [syncing, setSyncing] = useState(false)
  const [showSyncDialog, setShowSyncDialog] = useState(false)
  const [syncForm, setSyncForm] = useState({
    sourcePath: ''
  })

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin')
    }
  }, [status, router])

  const fetchFileDetail = useCallback(async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/files/${fileId}`)
      if (response.ok) {
        const data = await response.json()
        setFile(data)
      } else if (response.status === 404) {
        router.push('/dashboard')
      }
    } catch (error) {
      console.error('获取文件详情失败:', error)
    } finally {
      setLoading(false)
    }
  }, [fileId, router])

  const fetchSyncLogs = useCallback(async () => {
    try {
      const response = await fetch(`/api/sync/logs?fileId=${fileId}&limit=10`)
      if (response.ok) {
        const data = await response.json()
        setSyncLogs(data.logs || [])
      }
    } catch (error) {
      console.error('获取同步日志失败:', error)
    }
  }, [fileId])

  useEffect(() => {
    if (session) {
      fetchFileDetail()
      fetchCategories()
      fetchTags()
    }
  }, [session, fetchFileDetail])

  useEffect(() => {
    if (session && file) {
      fetchSyncLogs()
    }
  }, [session, file, fetchSyncLogs])

  const fetchCategories = async () => {
    try {
      const response = await fetch('/api/categories')
      if (response.ok) {
        const data = await response.json()
        setCategories(data.categories)
      }
    } catch (error) {
      console.error('获取分类失败:', error)
    }
  }

  const fetchTags = async () => {
    try {
      const response = await fetch('/api/tags')
      if (response.ok) {
        const data = await response.json()
        setTags(data.tags)
      }
    } catch (error) {
      console.error('获取标签失败:', error)
    }
  }

  const handleSync = async () => {
    if (!file) return
    
    try {
      setSyncing(true)
      const response = await fetch(`/api/sync/files/${file.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action: 'sync' })
      })

      if (response.ok) {
        const result = await response.json()
        alert(result.message || '同步成功！')
        fetchFileDetail() // 刷新文件详情
        fetchSyncLogs() // 刷新同步日志
      } else {
        const error = await response.json()
        alert(error.error || '同步失败')
      }
    } catch (error) {
      console.error('同步文件失败:', error)
      alert('同步失败，请重试')
    } finally {
      setSyncing(false)
    }
  }

  const handleDetectChanges = async () => {
    if (!file) return
    
    try {
      setSyncing(true)
      const response = await fetch(`/api/sync/files/${file.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action: 'detect' })
      })

      if (response.ok) {
        const result = await response.json()
        alert(result.message || '检测完成！')
        fetchFileDetail() // 刷新文件详情
      } else {
        const error = await response.json()
        alert(error.error || '检测失败')
      }
    } catch (error) {
      console.error('检测变更失败:', error)
      alert('检测失败，请重试')
    } finally {
      setSyncing(false)
    }
  }

  const handleSetupSync = async () => {
    if (!file || !syncForm.sourcePath.trim()) {
      alert('请输入源文件路径')
      return
    }
    
    try {
      setSyncing(true)
      const response = await fetch(`/api/sync/files/${file.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ sourcePath: syncForm.sourcePath.trim() })
      })

      if (response.ok) {
        alert('同步配置成功！')
        setShowSyncDialog(false)
        setSyncForm({ sourcePath: '' })
        fetchFileDetail() // 刷新文件详情
      } else {
        const error = await response.json()
        alert(error.error || '配置失败')
      }
    } catch (error) {
      console.error('配置同步失败:', error)
      alert('配置失败，请重试')
    } finally {
      setSyncing(false)
    }
  }

  const handleRemoveSync = async () => {
    if (!file || !confirm('确定要移除同步配置吗？')) {
      return
    }
    
    try {
      setSyncing(true)
      const response = await fetch(`/api/sync/files/${file.id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        alert('同步配置已移除！')
        fetchFileDetail() // 刷新文件详情
        fetchSyncLogs() // 刷新同步日志
      } else {
        const error = await response.json()
        alert(error.error || '移除失败')
      }
    } catch (error) {
      console.error('移除同步配置失败:', error)
      alert('移除失败，请重试')
    } finally {
      setSyncing(false)
    }
  }

  const openSourceFile = () => {
    if (file?.sourcePath) {
      // 尝试使用文件协议打开本地文件
      window.open(`file://${file.sourcePath}`, '_blank')
    }
  }

  const handleDelete = useCallback(async () => {
    if (!file || !confirm('确定要删除这个文件吗？此操作无法撤销。')) {
      return
    }

    try {
      setDeleting(true)
      const response = await fetch(`/api/files?id=${file.id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        // 设置localStorage标记，通知仪表盘刷新数据
        localStorage.setItem('fileUploaded', 'true')
        alert('文件删除成功！')
        router.push('/dashboard')
      } else {
        const error = await response.json()
        alert(error.error || '删除失败')
      }
    } catch (error) {
      console.error('删除文件失败:', error)
      alert('删除失败，请重试')
    } finally {
      setDeleting(false)
    }
  }, [file, router])

  const handleDownload = () => {
    if (file) {
      const link = document.createElement('a')
      link.href = `/api/files/${file.id}/download`
      link.download = file.originalName
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }

  const handleEdit = () => {
    if (file) {
      setEditForm({
        originalName: file.originalName,
        categoryId: file.category?.id || '',
        tags: file.tags.map(ft => ft.tag.name)
      })
      setShowEditDialog(true)
    }
  }

  const handleEditSubmit = async () => {
    if (!file) return
    
    try {
      setEditing(true)
      const response = await fetch(`/api/files/${file.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          categoryId: editForm.categoryId || null,
          tags: editForm.tags
        })
      })

      if (response.ok) {
        alert('文件更新成功！')
        setShowEditDialog(false)
        fetchFileDetail() // 重新获取文件详情
      } else {
        const error = await response.json()
        alert(error.error || '更新失败')
      }
    } catch (error) {
      console.error('更新文件失败:', error)
      alert('更新失败，请重试')
    } finally {
      setEditing(false)
    }
  }

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return <ImageIcon className="h-12 w-12 text-green-500" />
    if (mimeType.startsWith('video/')) return <Video className="h-12 w-12 text-purple-500" />
    if (mimeType.startsWith('audio/')) return <Music className="h-12 w-12 text-yellow-500" />
    return <FileText className="h-12 w-12 text-blue-500" />
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getSyncStatusColor = (status?: string) => {
    switch (status) {
      case 'synced': return 'bg-green-100 text-green-800'
      case 'pending': return 'bg-yellow-100 text-yellow-800'
      case 'conflict': return 'bg-red-100 text-red-800'
      case 'failed': return 'bg-red-100 text-red-800'
      case 'no_source': return 'bg-gray-100 text-gray-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getSyncStatusIcon = (status?: string) => {
    switch (status) {
      case 'synced':
        return <CheckCircle className="h-4 w-4" />
      case 'pending':
        return <Clock className="h-4 w-4" />
      case 'conflict':
      case 'failed':
        return <XCircle className="h-4 w-4" />
      case 'no_source':
        return <AlertTriangle className="h-4 w-4" />
      default:
        return <AlertTriangle className="h-4 w-4" />
    }
  }

  const getSyncStatusText = (status?: string) => {
    switch (status) {
      case 'synced': return '已同步'
      case 'pending': return '待同步'
      case 'conflict': return '冲突'
      case 'failed': return '失败'
      case 'no_source': return '未配置源文件'
      default: return '未知状态'
    }
  }

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!session || !file) {
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 头部导航 */}
        <div className="mb-6">
          <Link href="/dashboard">
            <Button variant="outline" className="flex items-center space-x-2">
              <ArrowLeft className="h-4 w-4" />
              <span>返回仪表盘</span>
            </Button>
          </Link>
        </div>

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {/* 文件预览区域 */}
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-start space-x-6">
              <div className="flex-shrink-0">
                {file.mimeType.startsWith('image/') ? (
                  <div className="relative">
                    <Image
                      src={`/api/files/${file.id}/preview`}
                      alt={file.originalName}
                      width={200}
                      height={200}
                      className="rounded-lg object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                        e.currentTarget.nextElementSibling?.classList.remove('hidden')
                      }}
                    />
                    <div className="hidden">
                      {getFileIcon(file.mimeType)}
                    </div>
                  </div>
                ) : (
                  getFileIcon(file.mimeType)
                )}
              </div>
              
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  {file.originalName}
                </h1>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
                  <div className="flex items-center space-x-2">
                    <HardDrive className="h-4 w-4" />
                    <span>{formatFileSize(file.size)}</span>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4" />
                    <span>上传于 {formatDate(file.uploadedAt)}</span>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <User className="h-4 w-4" />
                    <span>{file.user.name || file.user.email}</span>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <FileText className="h-4 w-4" />
                    <span>{file.mimeType}</span>
                  </div>
                </div>

                {/* 分类和标签 */}
                <div className="mt-4 space-y-2">
                  {file.category && (
                    <div className="flex items-center space-x-2">
                      <span className="text-sm text-gray-500">分类:</span>
                      <span 
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                        style={{ 
                          backgroundColor: file.category.color + '20',
                          color: file.category.color 
                        }}
                      >
                        {file.category.name}
                      </span>
                    </div>
                  )}
                  
                  {file.tags.length > 0 && (
                    <div className="flex items-start space-x-2">
                      <span className="text-sm text-gray-500 mt-1">标签:</span>
                      <div className="flex flex-wrap gap-1">
                        {file.tags.map((fileTag) => (
                          <span 
                            key={fileTag.tag.id}
                            className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                            style={{ 
                              backgroundColor: fileTag.tag.color + '20',
                              color: fileTag.tag.color 
                            }}
                          >
                            <Tag className="h-3 w-3 mr-1" />
                            {fileTag.tag.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 同步状态 */}
                <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                  <h3 className="text-sm font-medium text-gray-900 mb-3">文件同步</h3>
                  
                  {file.sourcePath ? (
                    <div className="space-y-3">
                      {/* 同步状态 */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">同步状态:</span>
                        <div className="flex items-center space-x-2">
                          {getSyncStatusIcon(file.syncStatus)}
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getSyncStatusColor(file.syncStatus)}`}>
                            {getSyncStatusText(file.syncStatus)}
                          </span>
                        </div>
                      </div>
                      
                      {/* 源文件路径 */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">源文件:</span>
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-mono text-gray-800 max-w-xs truncate" title={file.sourcePath}>
                            {file.sourcePath}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={openSourceFile}
                            className="p-1 h-6 w-6"
                            title="打开源文件"
                          >
                            <FolderOpen className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      
                      {/* 最后同步时间 */}
                      {file.lastSyncAt && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-600">最后同步:</span>
                          <span className="text-sm text-gray-800">{formatDate(file.lastSyncAt)}</span>
                        </div>
                      )}
                      
                      {/* 源文件修改时间 */}
                      {file.sourceModifiedAt && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-600">源文件修改:</span>
                          <span className="text-sm text-gray-800">{formatDate(file.sourceModifiedAt)}</span>
                        </div>
                      )}
                      
                      {/* 同步操作按钮 */}
                      <div className="flex space-x-2 pt-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleDetectChanges}
                          disabled={syncing}
                          className="flex items-center space-x-1"
                        >
                          <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
                          <span>检测变更</span>
                        </Button>
                        
                        {file.syncStatus === 'pending' || file.syncStatus === 'conflict' ? (
                          <Button
                            size="sm"
                            onClick={handleSync}
                            disabled={syncing}
                            className="flex items-center space-x-1"
                          >
                            <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
                            <span>立即同步</span>
                          </Button>
                        ) : null}
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleRemoveSync}
                          disabled={syncing}
                          className="text-red-600 hover:text-red-700"
                        >
                          移除同步
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-4">
                      <AlertTriangle className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm text-gray-600 mb-3">此文件尚未配置同步</p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowSyncDialog(true)}
                        className="flex items-center space-x-1 mx-auto"
                      >
                        <LinkIcon className="h-3 w-3" />
                        <span>配置同步</span>
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 操作按钮 */}
          <div className="px-6 py-4 bg-gray-50 flex justify-between items-center">
            <div className="text-sm text-gray-500">
              最后修改: {formatDate(file.updatedAt)}
            </div>
            
            <div className="flex space-x-3">
              <Button
                variant="outline"
                onClick={handleDownload}
                className="flex items-center space-x-2"
              >
                <Download className="h-4 w-4" />
                <span>下载</span>
              </Button>
              
              <Button
                variant="outline"
                onClick={handleEdit}
                className="flex items-center space-x-2"
              >
                <Edit className="h-4 w-4" />
                <span>编辑</span>
              </Button>
              
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center space-x-2"
              >
                <Trash2 className="h-4 w-4" />
                <span>{deleting ? '删除中...' : '删除'}</span>
              </Button>
            </div>
          </div>
        </div>

        {/* 同步日志区域 */}
        {file.sourcePath && syncLogs.length > 0 && (
          <div className="mt-6 bg-white rounded-lg shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">同步日志</h2>
            </div>
            <div className="p-6">
              <div className="space-y-3">
                {syncLogs.map((log) => (
                  <div key={log.id} className="flex items-start space-x-3 p-3 border rounded-lg">
                    <div className="flex-shrink-0 mt-0.5">
                      {getSyncStatusIcon(log.status)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-gray-900">
                          {log.syncType === 'upload' ? '上传同步' : 
                           log.syncType === 'download' ? '下载同步' : 
                           log.syncType === 'detect' ? '变更检测' : '同步操作'}
                        </p>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getSyncStatusColor(log.status)}`}>
                          {getSyncStatusText(log.status)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">{log.message}</p>
                      <p className="text-xs text-gray-500 mt-1">{formatDate(log.createdAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 编辑对话框 */}
        {showEditDialog && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
              <h3 className="text-lg font-semibold mb-4">编辑文件信息</h3>
              
              <div className="space-y-4">
                {/* 文件名显示（只读） */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    文件名
                  </label>
                  <input
                    type="text"
                    value={editForm.originalName}
                    disabled
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">文件名暂不支持修改</p>
                </div>

                {/* 分类选择 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    分类
                  </label>
                  <select
                    value={editForm.categoryId}
                    onChange={(e) => setEditForm(prev => ({ ...prev, categoryId: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">无分类</option>
                    {categories.map(category => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 标签输入 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    标签
                  </label>
                  <input
                    type="text"
                    value={editForm.tags.join(', ')}
                    onChange={(e) => setEditForm(prev => ({ 
                      ...prev, 
                      tags: e.target.value.split(',').map(tag => tag.trim()).filter(tag => tag) 
                    }))}
                    placeholder="输入标签，用逗号分隔"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">多个标签请用逗号分隔</p>
                </div>
              </div>

              {/* 对话框按钮 */}
              <div className="flex justify-end space-x-3 mt-6">
                <Button
                  variant="outline"
                  onClick={() => setShowEditDialog(false)}
                  disabled={editing}
                >
                  取消
                </Button>
                <Button
                  onClick={handleEditSubmit}
                  disabled={editing}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {editing ? '保存中...' : '保存'}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 同步配置对话框 */}
        {showSyncDialog && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
              <h3 className="text-lg font-semibold mb-4">配置文件同步</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    源文件路径
                  </label>
                  <input
                    type="text"
                    value={syncForm.sourcePath}
                    onChange={(e) => setSyncForm(prev => ({ ...prev, sourcePath: e.target.value }))}
                    placeholder="请输入本地文件的完整路径"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    例如: /Users/username/Documents/myfile.pdf
                  </p>
                </div>
                
                <div className="bg-blue-50 p-3 rounded-md">
                  <p className="text-sm text-blue-800">
                    <strong>提示:</strong> 配置同步后，系统将监控源文件的变化，并自动同步到云端。
                  </p>
                </div>
              </div>

              {/* 对话框按钮 */}
              <div className="flex justify-end space-x-3 mt-6">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowSyncDialog(false)
                    setSyncForm({ sourcePath: '' })
                  }}
                  disabled={syncing}
                >
                  取消
                </Button>
                <Button
                  onClick={handleSetupSync}
                  disabled={syncing || !syncForm.sourcePath.trim()}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {syncing ? '配置中...' : '确认配置'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}