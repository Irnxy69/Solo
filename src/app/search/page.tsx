'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search, Filter, X, Calendar, FileType, Tag, Folder, Grid, List, Download, Trash2, Eye } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Label } from '@/components/ui/Label'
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

interface Category {
  id: string
  name: string
}

interface TagItem {
  id: string
  name: string
}

interface SearchFilters {
  query: string
  categoryId: string
  mimeType: string
  dateFrom: string
  dateTo: string
  minSize: string
  maxSize: string
  tags: string[]
}

export default function SearchPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()
  
  const [files, setFiles] = useState<FileItem[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [tags, setTags] = useState<TagItem[]>([])
  const [loading, setLoading] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  
  const [filters, setFilters] = useState<SearchFilters>({
    query: searchParams.get('q') || '',
    categoryId: searchParams.get('categoryId') || '',
    mimeType: '',
    dateFrom: '',
    dateTo: '',
    minSize: '',
    maxSize: '',
    tags: []
  })

  const fetchCategories = async () => {
    try {
      const response = await fetch('/api/categories')
      if (response.ok) {
        const data = await response.json()
        setCategories(data.categories)
      }
    } catch (error) {
      console.error('Fetch categories error:', error)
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
      console.error('Fetch tags error:', error)
    }
  }

  const searchFiles = useCallback(async (page = 1) => {
    try {
      setLoading(true)
      
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '20'
      })
      
      if (filters.query) params.append('search', filters.query)
      if (filters.categoryId) params.append('categoryId', filters.categoryId)
      if (filters.mimeType) params.append('mimeType', filters.mimeType)
      
      const response = await fetch(`/api/files?${params}`)
      if (!response.ok) throw new Error('搜索失败')
      
      const data = await response.json()
      
      // 客户端筛选（日期、大小、标签）
      let filteredFiles = data.files
      
      if (filters.dateFrom) {
        const fromDate = new Date(filters.dateFrom)
        filteredFiles = filteredFiles.filter((file: FileItem) => 
          new Date(file.uploadedAt) >= fromDate
        )
      }
      
      if (filters.dateTo) {
        const toDate = new Date(filters.dateTo)
        toDate.setHours(23, 59, 59, 999)
        filteredFiles = filteredFiles.filter((file: FileItem) => 
          new Date(file.uploadedAt) <= toDate
        )
      }
      
      if (filters.minSize) {
        const minBytes = parseInt(filters.minSize) * 1024 * 1024 // MB to bytes
        filteredFiles = filteredFiles.filter((file: FileItem) => 
          file.size >= minBytes
        )
      }
      
      if (filters.maxSize) {
        const maxBytes = parseInt(filters.maxSize) * 1024 * 1024 // MB to bytes
        filteredFiles = filteredFiles.filter((file: FileItem) => 
          file.size <= maxBytes
        )
      }
      
      if (filters.tags.length > 0) {
        filteredFiles = filteredFiles.filter((file: FileItem) => 
          filters.tags.some(tagName => 
            file.tags.some(fileTag => fileTag.tag.name === tagName)
          )
        )
      }
      
      setFiles(filteredFiles)
      setTotalPages(Math.ceil(filteredFiles.length / 20))
      setCurrentPage(page)
    } catch (error) {
      console.error('Search error:', error)
      alert('搜索失败，请重试')
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    if (session) {
      fetchCategories()
      fetchTags()
    }
  }, [session])

  useEffect(() => {
    if (session && (filters.categoryId || filters.query)) {
      searchFiles()
    }
  }, [session, filters.categoryId, filters.query, searchFiles])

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
    searchFiles(1)
  }

  const clearFilters = () => {
    setFilters({
      query: '',
      categoryId: '',
      mimeType: '',
      dateFrom: '',
      dateTo: '',
      minSize: '',
      maxSize: '',
      tags: []
    })
    setFiles([])
  }

  const addTag = (tagName: string) => {
    if (!filters.tags.includes(tagName)) {
      setFilters(prev => ({
        ...prev,
        tags: [...prev.tags, tagName]
      }))
    }
  }

  const removeTag = (tagName: string) => {
    setFilters(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagName)
    }))
  }

  const handleDeleteFile = async (fileId: string) => {
    if (!confirm('确定要删除这个文件吗？')) return
    
    try {
      const response = await fetch(`/api/files?id=${fileId}`, {
        method: 'DELETE'
      })
      
      if (!response.ok) throw new Error('删除文件失败')
      
      // 重新搜索
      searchFiles(currentPage)
      alert('文件删除成功')
    } catch (error) {
      console.error('Delete file error:', error)
      alert('删除文件失败')
    }
  }

  const FileCard = ({ file }: { file: FileItem }) => (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center space-x-3">
          <div className="flex-shrink-0">
            {getFileIcon(file.mimeType)}
          </div>
        </div>
        <div className="flex items-center space-x-1">
          <Button variant="ghost" size="sm">
            <Eye className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm">
            <Download className="h-4 w-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => handleDeleteFile(file.id)}
          >
            <Trash2 className="h-4 w-4 text-red-500" />
          </Button>
        </div>
      </div>
      
      <h3 className="font-medium text-gray-900 truncate mb-2">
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

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 搜索栏 */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">文件搜索</h1>
          
          <div className="space-y-4">
            {/* 基础搜索 */}
            <div className="flex gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    type="text"
                    placeholder="搜索文件名..."
                    value={filters.query}
                    onChange={(e) => setFilters(prev => ({ ...prev, query: e.target.value }))}
                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                    className="pl-10"
                  />
                </div>
              </div>
              <Button onClick={handleSearch} disabled={loading}>
                {loading ? '搜索中...' : '搜索'}
              </Button>
              <Button 
                variant="outline" 
                onClick={() => setShowFilters(!showFilters)}
              >
                <Filter className="h-4 w-4 mr-2" />
                高级筛选
              </Button>
            </div>
            
            {/* 高级筛选 */}
            {showFilters && (
              <div className="border-t pt-4 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* 分类筛选 */}
                  <div>
                    <Label htmlFor="category">分类</Label>
                    <select
                      id="category"
                      value={filters.categoryId}
                      onChange={(e) => setFilters(prev => ({ ...prev, categoryId: e.target.value }))}
                      className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="">所有分类</option>
                      {categories.map(category => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  {/* 文件类型筛选 */}
                  <div>
                    <Label htmlFor="mimeType">文件类型</Label>
                    <select
                      id="mimeType"
                      value={filters.mimeType}
                      onChange={(e) => setFilters(prev => ({ ...prev, mimeType: e.target.value }))}
                      className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="">所有类型</option>
                      <option value="image">图片</option>
                      <option value="video">视频</option>
                      <option value="audio">音频</option>
                      <option value="application/pdf">PDF</option>
                      <option value="text">文本</option>
                    </select>
                  </div>
                  
                  {/* 日期范围 */}
                  <div>
                    <Label htmlFor="dateFrom">上传日期（从）</Label>
                    <Input
                      id="dateFrom"
                      type="date"
                      value={filters.dateFrom}
                      onChange={(e) => setFilters(prev => ({ ...prev, dateFrom: e.target.value }))}
                      className="mt-1"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="dateTo">上传日期（到）</Label>
                    <Input
                      id="dateTo"
                      type="date"
                      value={filters.dateTo}
                      onChange={(e) => setFilters(prev => ({ ...prev, dateTo: e.target.value }))}
                      className="mt-1"
                    />
                  </div>
                  
                  {/* 文件大小 */}
                  <div>
                    <Label htmlFor="minSize">最小大小（MB）</Label>
                    <Input
                      id="minSize"
                      type="number"
                      min="0"
                      value={filters.minSize}
                      onChange={(e) => setFilters(prev => ({ ...prev, minSize: e.target.value }))}
                      placeholder="0"
                      className="mt-1"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="maxSize">最大大小（MB）</Label>
                    <Input
                      id="maxSize"
                      type="number"
                      min="0"
                      value={filters.maxSize}
                      onChange={(e) => setFilters(prev => ({ ...prev, maxSize: e.target.value }))}
                      placeholder="无限制"
                      className="mt-1"
                    />
                  </div>
                </div>
                
                {/* 标签筛选 */}
                <div>
                  <Label>标签筛选</Label>
                  <div className="mt-2 space-y-2">
                    {/* 已选标签 */}
                    {filters.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {filters.tags.map(tagName => (
                          <span
                            key={tagName}
                            className="inline-flex items-center bg-blue-100 text-blue-800 text-sm px-3 py-1 rounded-full"
                          >
                            {tagName}
                            <button
                              type="button"
                              onClick={() => removeTag(tagName)}
                              className="ml-2 text-blue-600 hover:text-blue-800"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    
                    {/* 可选标签 */}
                    <div className="flex flex-wrap gap-2">
                      {tags
                        .filter(tag => !filters.tags.includes(tag.name))
                        .slice(0, 10)
                        .map(tag => (
                          <button
                            key={tag.id}
                            type="button"
                            onClick={() => addTag(tag.name)}
                            className="inline-block bg-gray-100 text-gray-700 text-sm px-3 py-1 rounded-full hover:bg-gray-200 transition-colors"
                          >
                            {tag.name}
                          </button>
                        ))}
                    </div>
                  </div>
                </div>
                
                <div className="flex justify-end space-x-3">
                  <Button variant="outline" onClick={clearFilters}>
                    清空筛选
                  </Button>
                  <Button onClick={handleSearch} disabled={loading}>
                    应用筛选
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 搜索结果 */}
        {files.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-medium text-gray-900">
                搜索结果 ({files.length} 个文件)
              </h2>
              <div className="flex items-center space-x-3">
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
            
            {viewMode === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {files.map((file) => (
                  <FileCard key={file.id} file={file} />
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {files.map((file) => (
                  <div key={file.id} className="flex items-center p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                    <div className="flex-shrink-0 mr-3">
                      {getFileIcon(file.mimeType)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {file.originalName}
                      </p>
                      <p className="text-sm text-gray-500">
                        {formatFileSize(file.size)} • {formatDate(file.uploadedAt)}
                        {file.category && ` • ${file.category.name}`}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button variant="ghost" size="sm">
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm">
                        <Download className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => handleDeleteFile(file.id)}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 空状态 */}
        {!loading && files.length === 0 && (filters.query || filters.categoryId || showFilters) && (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <Search className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-500 mb-4">未找到匹配的文件</p>
            <Button variant="outline" onClick={clearFilters}>
              清空搜索条件
            </Button>
          </div>
        )}

        {/* 加载状态 */}
        {loading && (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        )}
      </div>
    </div>
  )
}