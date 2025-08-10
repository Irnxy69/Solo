'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search, Filter, Grid, List, Download, Trash2, Eye, MoreVertical } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { formatFileSize, formatDate, getFileIcon } from '@/lib/utils'

interface FileItem {
  id: string
  filename: string
  originalName: string
  path: string
  size: number
  mimeType: string
  uploadedAt: string
  category?: {
    id: string
    name: string
  }
  tags: {
    tag: {
      id: string
      name: string
    }
  }[]
}

interface FilesResponse {
  files: FileItem[]
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
}

// 获取MIME类型的中文标签
const getMimeTypeLabel = (mimeType: string): string => {
  switch (mimeType) {
    case 'image':
      return '图片'
    case 'video':
      return '视频'
    case 'audio':
      return '音频'
    case 'application':
      return '文档'
    case 'other':
      return '其他'
    default:
      return '全部'
  }
}

export default function FilesPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()
  
  const [files, setFiles] = useState<FileItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set())
  const [currentMimeType, setCurrentMimeType] = useState<string>('')
  const [currentCategoryId, setCurrentCategoryId] = useState<string>('')
  const [currentCategoryName, setCurrentCategoryName] = useState<string>('')
  const [downloadingFiles, setDownloadingFiles] = useState<Set<string>>(new Set())

  const fetchFiles = async (page = 1, searchQuery = '', mimeTypeFilter = '', categoryIdFilter = '') => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '20',
        search: searchQuery
      })
      
      if (mimeTypeFilter) {
        params.append('mimeType', mimeTypeFilter)
      }
      
      if (categoryIdFilter) {
        params.append('categoryId', categoryIdFilter)
      }
      
      const response = await fetch(`/api/files?${params}`)
      if (!response.ok) throw new Error('获取文件列表失败')
      
      const data: FilesResponse = await response.json()
      setFiles(data.files)
      setTotalPages(data.pagination.pages)
      setCurrentPage(page)
    } catch (error) {
      console.error('Fetch files error:', error)
      alert('获取文件列表失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (session) {
      const mimeType = searchParams.get('mimeType') || ''
      const categoryId = searchParams.get('categoryId') || ''
      setCurrentMimeType(mimeType)
      setCurrentCategoryId(categoryId)
      
      // 如果有categoryId，获取分类名称
      if (categoryId) {
        fetchCategoryName(categoryId)
      } else {
        setCurrentCategoryName('')
      }
      
      fetchFiles(1, '', mimeType, categoryId)
    }
  }, [session, searchParams])

  const fetchCategoryName = async (categoryId: string) => {
    try {
      const response = await fetch('/api/categories')
      if (response.ok) {
        const data = await response.json()
        const category = data.categories.find((cat: any) => cat.id === categoryId)
        setCurrentCategoryName(category?.name || '')
      }
    } catch (error) {
      console.error('Fetch category name error:', error)
    }
  }

  // 检查登录状态
  if (status === 'loading') {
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

  const handleSearch = () => {
    fetchFiles(1, search, currentMimeType, currentCategoryId)
  }

  const handleDeleteFile = async (fileId: string) => {
    if (!confirm('确定要删除这个文件吗？')) return
    
    try {
      const response = await fetch(`/api/files?id=${fileId}`, {
        method: 'DELETE'
      })
      
      if (!response.ok) throw new Error('删除文件失败')
      
      // 重新获取文件列表
      fetchFiles(currentPage, search, currentMimeType, currentCategoryId)
      alert('文件删除成功')
    } catch (error) {
      console.error('Delete file error:', error)
      alert('删除文件失败')
    }
  }

  const toggleFileSelection = (fileId: string) => {
    const newSelected = new Set(selectedFiles)
    if (newSelected.has(fileId)) {
      newSelected.delete(fileId)
    } else {
      newSelected.add(fileId)
    }
    setSelectedFiles(newSelected)
  }

  const handleBatchDelete = async () => {
    if (selectedFiles.size === 0) return
    if (!confirm(`确定要删除选中的 ${selectedFiles.size} 个文件吗？`)) return
    
    try {
      for (const fileId of selectedFiles) {
        await fetch(`/api/files?id=${fileId}`, { method: 'DELETE' })
      }
      
      setSelectedFiles(new Set())
      fetchFiles(currentPage, search, currentMimeType, currentCategoryId)
      alert('批量删除成功')
    } catch (error) {
      console.error('Batch delete error:', error)
      alert('批量删除失败')
    }
  }

  // 处理文件查看
  const handleViewFile = (fileId: string) => {
    router.push(`/files/${fileId}`)
  }

  // 处理文件下载
  const handleDownloadFile = async (file: FileItem) => {
    try {
      setDownloadingFiles(prev => new Set(prev).add(file.id))
      
      const response = await fetch(`/api/files/${file.id}/download`)
      if (!response.ok) throw new Error('下载失败')
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.style.display = 'none'
      a.href = url
      a.download = file.originalName
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      console.error('Download error:', error)
      alert('下载失败')
    } finally {
      setDownloadingFiles(prev => {
        const newSet = new Set(prev)
        newSet.delete(file.id)
        return newSet
      })
    }
  }

  const FileCard = ({ file }: { file: FileItem }) => (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 hover:shadow-lg hover:border-gray-300 transition-all duration-200 transform hover:-translate-y-1">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center space-x-3">
          <input
            type="checkbox"
            checked={selectedFiles.has(file.id)}
            onChange={() => toggleFileSelection(file.id)}
            className="rounded border-gray-300"
          />
          <div className="flex-shrink-0">
            {getFileIcon(file.mimeType)}
          </div>
        </div>
        <div className="flex items-center space-x-1">
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => handleViewFile(file.id)}
            title="查看文件"
          >
            <Eye className="h-4 w-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => handleDownloadFile(file)}
            disabled={downloadingFiles.has(file.id)}
            title="下载文件"
          >
            {downloadingFiles.has(file.id) ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600"></div>
            ) : (
              <Download className="h-4 w-4" />
            )}
          </Button>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => handleDeleteFile(file.id)}
            title="删除文件"
          >
            <Trash2 className="h-4 w-4 text-red-500" />
          </Button>
        </div>
      </div>
      
      <h3 
        className="font-medium text-gray-900 truncate mb-2 cursor-pointer hover:text-blue-600 transition-colors"
        onClick={() => handleViewFile(file.id)}
        title="点击查看文件详情"
      >
        {file.originalName}
      </h3>
      
      <div className="text-sm text-gray-500 space-y-1">
        <p>{formatFileSize(file.size)}</p>
        <p>{formatDate(file.uploadedAt)}</p>
        {file.category && (
          <span className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">
            {file.category.name}
          </span>
        )}
      </div>
      
      {file.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {file.tags.map(({ tag }) => (
            <span
              key={tag.id}
              className="inline-block bg-gray-100 text-gray-700 text-xs px-2 py-1 rounded"
            >
              {tag.name}
            </span>
          ))}
        </div>
      )}
    </div>
  )

  const FileRow = ({ file }: { file: FileItem }) => (
    <tr className="hover:bg-gray-50">
      <td className="px-6 py-4 whitespace-nowrap">
        <input
          type="checkbox"
          checked={selectedFiles.has(file.id)}
          onChange={() => toggleFileSelection(file.id)}
          className="rounded border-gray-300"
        />
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <div className="flex items-center">
          <div className="flex-shrink-0 mr-3">
            {getFileIcon(file.mimeType)}
          </div>
          <div>
            <div 
              className="text-sm font-medium text-gray-900 cursor-pointer hover:text-blue-600 transition-colors"
              onClick={() => handleViewFile(file.id)}
              title="点击查看文件详情"
            >
              {file.originalName}
            </div>
            <div className="text-sm text-gray-500">
              {formatFileSize(file.size)}
            </div>
          </div>
        </div>
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
        {file.category?.name || '-'}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
        {formatDate(file.uploadedAt)}
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <div className="flex flex-wrap gap-1">
          {file.tags.map(({ tag }) => (
            <span
              key={tag.id}
              className="inline-block bg-gray-100 text-gray-700 text-xs px-2 py-1 rounded"
            >
              {tag.name}
            </span>
          ))}
        </div>
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
        <div className="flex items-center space-x-2">
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => handleViewFile(file.id)}
            title="查看文件"
          >
            <Eye className="h-4 w-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => handleDownloadFile(file)}
            disabled={downloadingFiles.has(file.id)}
            title="下载文件"
          >
            {downloadingFiles.has(file.id) ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600"></div>
            ) : (
              <Download className="h-4 w-4" />
            )}
          </Button>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => handleDeleteFile(file.id)}
            title="删除文件"
          >
            <Trash2 className="h-4 w-4 text-red-500" />
          </Button>
        </div>
      </td>
    </tr>
  )

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 页面标题和操作栏 */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
            <h1 className="text-2xl font-bold text-gray-900">文件管理</h1>
            <div className="mt-4 sm:mt-0 flex items-center space-x-3">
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
          
          {/* 当前筛选状态 */}
          {(currentMimeType || currentCategoryId) && (
            <div className="mb-4 p-3 bg-blue-50 rounded-lg flex items-center justify-between">
              <div className="flex items-center space-x-4">
                {currentMimeType && (
                  <span className="text-sm text-blue-700">
                    文件类型: {getMimeTypeLabel(currentMimeType)}
                  </span>
                )}
                {currentCategoryId && (
                  <span className="text-sm text-blue-700">
                    分类: {currentCategoryName || '加载中...'}
                  </span>
                )}
              </div>
              <Button 
                size="sm" 
                variant="outline"
                onClick={() => {
                  setCurrentMimeType('')
                  setCurrentCategoryId('')
                  setCurrentCategoryName('')
                  router.push('/files')
                }}
              >
                清除筛选
              </Button>
            </div>
          )}
          
          {/* 搜索和筛选 */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  type="text"
                  placeholder="搜索文件名..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  className="pl-10"
                />
              </div>
            </div>
            <Button onClick={handleSearch}>
              搜索
            </Button>
            <Button variant="outline">
              <Filter className="h-4 w-4 mr-2" />
              筛选
            </Button>
          </div>
          
          {/* 批量操作 */}
          {selectedFiles.size > 0 && (
            <div className="mt-4 p-3 bg-blue-50 rounded-lg flex items-center justify-between">
              <span className="text-sm text-blue-700">
                已选择 {selectedFiles.size} 个文件
              </span>
              <div className="flex items-center space-x-2">
                <Button size="sm" variant="outline">
                  批量下载
                </Button>
                <Button size="sm" variant="destructive" onClick={handleBatchDelete}>
                  批量删除
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* 文件列表 */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : files.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <p className="text-gray-500 mb-4">暂无文件</p>
            <Button onClick={() => router.push('/upload')}>上传文件</Button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {files.map((file) => (
              <FileCard key={file.id} file={file} />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <input
                      type="checkbox"
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedFiles(new Set(files.map(f => f.id)))
                        } else {
                          setSelectedFiles(new Set())
                        }
                      }}
                      className="rounded border-gray-300"
                    />
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    文件名
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    分类
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    上传时间
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    标签
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {files.map((file) => (
                  <FileRow key={file.id} file={file} />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 分页 */}
        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center space-x-2">
            <Button
              variant="outline"
              disabled={currentPage === 1}
              onClick={() => fetchFiles(currentPage - 1, search, currentMimeType, currentCategoryId)}
            >
              上一页
            </Button>
            <span className="text-sm text-gray-700">
              第 {currentPage} 页，共 {totalPages} 页
            </span>
            <Button
              variant="outline"
              disabled={currentPage === totalPages}
              onClick={() => fetchFiles(currentPage + 1, search, currentMimeType, currentCategoryId)}
            >
              下一页
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}