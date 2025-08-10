'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useCallback } from 'react'

import { Button } from '@/components/ui/Button'
import { 
  Upload, 
  Search, 
  Filter, 
  Grid, 
  List, 
  Plus,
  FileText,
  Image as ImageIcon,
  Video,
  Music,
  Archive
} from 'lucide-react'
import Link from 'next/link'

interface FileStats {
  total: number
  images: number
  documents: number
  videos: number
  audio: number
  others: number
}

interface FileItem {
  id: string
  filename: string
  originalName: string
  size: number
  mimeType: string
  uploadedAt: string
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
}

export default function DashboardPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [stats, setStats] = useState<FileStats>({
    total: 0,
    images: 0,
    documents: 0,
    videos: 0,
    audio: 0,
    others: 0
  })
  const [files, setFiles] = useState<FileItem[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin')
    }
  }, [status, router])

  // 获取文件统计数据
  const fetchStats = async () => {
    try {
      const response = await fetch('/api/files/stats')
      if (response.ok) {
        const data = await response.json()
        setStats(data)
      }
    } catch (error) {
      console.error('获取统计数据失败:', error)
    }
  }

  // 获取文件列表
  const fetchFiles = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/files?limit=10&sortBy=uploadedAt&sortOrder=desc')
      if (response.ok) {
        const data = await response.json()
        setFiles(data.files || [])
      }
    } catch (error) {
      console.error('获取文件列表失败:', error)
    } finally {
      setLoading(false)
    }
  }

  // 刷新所有数据
  const refreshData = useCallback(async () => {
    if (session) {
      await Promise.all([fetchStats(), fetchFiles()])
    }
  }, [session])

  useEffect(() => {
    if (session) {
      fetchStats()
      fetchFiles()
    }
  }, [session])

  // 监听页面焦点，当从其他页面返回时刷新数据
  useEffect(() => {
    const handleFocus = () => {
      if (session) {
        refreshData()
      }
    }

    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [session, refreshData])

  // 监听存储事件，当有文件上传时刷新数据
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'fileUploaded' && session) {
        refreshData()
        // 清除标记
        localStorage.removeItem('fileUploaded')
      }
    }

    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [session, refreshData])

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!session) {
    return null
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="sm:flex sm:items-center">
          <div className="sm:flex-auto">
            <h1 className="text-2xl font-semibold text-gray-900">
              文件管理仪表板
            </h1>
            <p className="mt-2 text-sm text-gray-700">
              管理您的所有文件，查看统计信息和最近活动
            </p>
          </div>
          <div className="mt-4 sm:mt-0 sm:ml-16 sm:flex-none">
            <Link href="/upload">
              <Button className="flex items-center space-x-2">
                <Upload className="h-4 w-4" />
                <span>上传文件</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-6">
          <Link href="/files">
            <div className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow cursor-pointer">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <FileText className="h-6 w-6 text-gray-400" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        总文件数
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stats.total}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </Link>

          <Link href="/files?mimeType=image">
            <div className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow cursor-pointer">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <ImageIcon className="h-6 w-6 text-green-400" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        图片
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stats.images}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </Link>

          <Link href="/files?mimeType=application">
            <div className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow cursor-pointer">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <FileText className="h-6 w-6 text-blue-400" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        文档
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stats.documents}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </Link>

          <Link href="/files?mimeType=video">
            <div className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow cursor-pointer">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <Video className="h-6 w-6 text-purple-400" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        视频
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stats.videos}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </Link>

          <Link href="/files?mimeType=audio">
            <div className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow cursor-pointer">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <Music className="h-6 w-6 text-yellow-400" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        音频
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stats.audio}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </Link>

          <Link href="/files?mimeType=other">
            <div className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow cursor-pointer">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <Archive className="h-6 w-6 text-red-400" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        其他
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stats.others}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </Link>
        </div>

        {/* Quick Actions */}
        <div className="mt-8">
          <h2 className="text-lg font-medium text-gray-900 mb-4">快速操作</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link href="/upload">
              <div className="relative group bg-white p-6 focus-within:ring-2 focus-within:ring-inset focus-within:ring-blue-500 rounded-lg shadow hover:shadow-md transition-shadow">
                <div>
                  <span className="rounded-lg inline-flex p-3 bg-blue-50 text-blue-700 ring-4 ring-white">
                    <Upload className="h-6 w-6" />
                  </span>
                </div>
                <div className="mt-8">
                  <h3 className="text-lg font-medium">
                    <span className="absolute inset-0" aria-hidden="true" />
                    上传文件
                  </h3>
                  <p className="mt-2 text-sm text-gray-500">
                    上传新文件到您的文件库
                  </p>
                </div>
              </div>
            </Link>

            <Link href="/search">
              <div className="relative group bg-white p-6 focus-within:ring-2 focus-within:ring-inset focus-within:ring-blue-500 rounded-lg shadow hover:shadow-md transition-shadow">
                <div>
                  <span className="rounded-lg inline-flex p-3 bg-green-50 text-green-700 ring-4 ring-white">
                    <Search className="h-6 w-6" />
                  </span>
                </div>
                <div className="mt-8">
                  <h3 className="text-lg font-medium">
                    <span className="absolute inset-0" aria-hidden="true" />
                    搜索文件
                  </h3>
                  <p className="mt-2 text-sm text-gray-500">
                    快速查找您需要的文件
                  </p>
                </div>
              </div>
            </Link>

            <Link href="/categories">
              <div className="relative group bg-white p-6 focus-within:ring-2 focus-within:ring-inset focus-within:ring-blue-500 rounded-lg shadow hover:shadow-md transition-shadow">
                <div>
                  <span className="rounded-lg inline-flex p-3 bg-purple-50 text-purple-700 ring-4 ring-white">
                    <Plus className="h-6 w-6" />
                  </span>
                </div>
                <div className="mt-8">
                  <h3 className="text-lg font-medium">
                    <span className="absolute inset-0" aria-hidden="true" />
                    管理分类
                  </h3>
                  <p className="mt-2 text-sm text-gray-500">
                    创建和管理文件分类
                  </p>
                </div>
              </div>
            </Link>

            <div className="relative group bg-white p-6 focus-within:ring-2 focus-within:ring-inset focus-within:ring-blue-500 rounded-lg shadow hover:shadow-md transition-shadow">
              <div>
                <span className="rounded-lg inline-flex p-3 bg-yellow-50 text-yellow-700 ring-4 ring-white">
                  <Filter className="h-6 w-6" />
                </span>
              </div>
              <div className="mt-8">
                <h3 className="text-lg font-medium">
                  <span className="absolute inset-0" aria-hidden="true" />
                  高级筛选
                </h3>
                <p className="mt-2 text-sm text-gray-500">
                  使用高级筛选功能
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Files */}
        <div className="mt-8">
          <div className="sm:flex sm:items-center">
            <div className="sm:flex-auto">
              <h2 className="text-lg font-medium text-gray-900">最近文件</h2>
              <p className="mt-1 text-sm text-gray-500">
                您最近上传或修改的文件
              </p>
            </div>
            <div className="mt-4 sm:mt-0 sm:ml-16 sm:flex-none">
              <div className="flex space-x-2">
                <Button
                  variant={viewMode === 'grid' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setViewMode('grid')}
                >
                  <Grid className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === 'list' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setViewMode('list')}
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-6 bg-white shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              {loading ? (
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                  <p className="mt-2 text-sm text-gray-500">加载中...</p>
                </div>
              ) : files.length === 0 ? (
                <div className="text-center">
                  <FileText className="mx-auto h-12 w-12 text-gray-400" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900">
                    暂无文件
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    开始上传您的第一个文件
                  </p>
                  <div className="mt-6">
                    <Link href="/upload">
                      <Button>
                        <Upload className="h-4 w-4 mr-2" />
                        上传文件
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className={viewMode === 'grid' ? 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3' : 'space-y-3'}>
                  {files.map((file) => {
                    const getFileIcon = (mimeType: string) => {
                      if (mimeType.startsWith('image/')) return <ImageIcon className="h-8 w-8 text-green-500" />
                      if (mimeType.startsWith('video/')) return <Video className="h-8 w-8 text-purple-500" />
                      if (mimeType.startsWith('audio/')) return <Music className="h-8 w-8 text-yellow-500" />
                      return <FileText className="h-8 w-8 text-blue-500" />
                    }

                    const formatFileSize = (bytes: number) => {
                      if (bytes === 0) return '0 Bytes'
                      const k = 1024
                      const sizes = ['Bytes', 'KB', 'MB', 'GB']
                      const i = Math.floor(Math.log(bytes) / Math.log(k))
                      return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
                    }

                    const formatDate = (dateString: string) => {
                      return new Date(dateString).toLocaleDateString('zh-CN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })
                    }

                    return (
                      <Link key={file.id} href={`/files/${file.id}`}>
                        <div className="group cursor-pointer border border-gray-200 rounded-lg p-4 hover:border-blue-300 hover:shadow-md transition-all">
                          <div className="flex items-start space-x-3">
                            <div className="flex-shrink-0">
                              {getFileIcon(file.mimeType)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate group-hover:text-blue-600">
                                {file.originalName}
                              </p>
                              <p className="text-xs text-gray-500 mt-1">
                                {formatFileSize(file.size)} • {formatDate(file.uploadedAt)}
                              </p>
                              {file.category && (
                                <span 
                                  className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium mt-2"
                                  style={{ 
                                    backgroundColor: file.category.color + '20',
                                    color: file.category.color 
                                  }}
                                >
                                  {file.category.name}
                                </span>
                              )}
                              {file.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-2">
                                  {file.tags.slice(0, 3).map((fileTag) => (
                                    <span 
                                      key={fileTag.tag.id}
                                      className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium"
                                      style={{ 
                                        backgroundColor: fileTag.tag.color + '20',
                                        color: fileTag.tag.color 
                                      }}
                                    >
                                      {fileTag.tag.name}
                                    </span>
                                  ))}
                                  {file.tags.length > 3 && (
                                    <span className="text-xs text-gray-400">+{file.tags.length - 3}</span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
  )
}