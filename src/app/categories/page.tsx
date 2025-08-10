'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Plus, Edit, Trash2, Folder, Search, Download, Image, FileText, Video, Music, File } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Label } from '@/components/ui/Label'

interface Category {
  id: string
  name: string
  description?: string
  createdAt: string
  _count: {
    files: number
  }
}

interface CategoryFormData {
  name: string
  description: string
}

interface FileStats {
  total: number
  images: number
  documents: number
  videos: number
  audio: number
  others: number
}

interface FileTypeCategory {
  id: string
  name: string
  type: string
  count: number
  icon: any
  color: string
}

export default function CategoriesPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [formData, setFormData] = useState<CategoryFormData>({
    name: '',
    description: ''
  })
  const [submitting, setSubmitting] = useState(false)
  const [exportingCategories, setExportingCategories] = useState<Set<string>>(new Set())
  const [fileStats, setFileStats] = useState<FileStats | null>(null)
  const [statsLoading, setStatsLoading] = useState(true)
  const [exportingFileTypes, setExportingFileTypes] = useState<Set<string>>(new Set())

  const fetchCategories = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/categories')
      if (!response.ok) throw new Error('获取分类列表失败')
      
      const data = await response.json()
      setCategories(data.categories)
    } catch (error) {
      console.error('Fetch categories error:', error)
      alert('获取分类列表失败')
    } finally {
      setLoading(false)
    }
  }

  const fetchFileStats = async () => {
    try {
      setStatsLoading(true)
      const response = await fetch('/api/files/stats')
      if (!response.ok) throw new Error('获取文件统计失败')
      
      const stats = await response.json()
      setFileStats(stats)
    } catch (error) {
      console.error('Fetch file stats error:', error)
      alert('获取文件统计失败')
    } finally {
      setStatsLoading(false)
    }
  }

  useEffect(() => {
    if (session) {
      fetchCategories()
      fetchFileStats()
    }
  }, [session])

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name.trim()) return
    
    setSubmitting(true)
    
    try {
      const url = editingCategory 
        ? `/api/categories?id=${editingCategory.id}`
        : '/api/categories'
      
      const method = editingCategory ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || '操作失败')
      }
      
      // 重新获取分类列表
      await fetchCategories()
      
      // 重置表单
      setFormData({ name: '', description: '' })
      setShowForm(false)
      setEditingCategory(null)
      
      alert(editingCategory ? '分类更新成功' : '分类创建成功')
    } catch (error) {
      console.error('Submit error:', error)
      alert(error instanceof Error ? error.message : '操作失败')
    } finally {
      setSubmitting(false)
    }
  }



  const handleDelete = async (category: Category, e: React.MouseEvent) => {
    e.stopPropagation() // 阻止事件冒泡
    
    if (category._count.files > 0) {
      alert(`该分类下还有 ${category._count.files} 个文件，无法删除`)
      return
    }
    
    if (!confirm(`确定要删除分类 "${category.name}" 吗？`)) return
    
    try {
      const response = await fetch(`/api/categories?id=${category.id}`, {
        method: 'DELETE'
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || '删除失败')
      }
      
      await fetchCategories()
      alert('分类删除成功')
    } catch (error) {
      console.error('Delete error:', error)
      alert(error instanceof Error ? error.message : '删除失败')
    }
  }

  const handleEdit = (category: Category, e: React.MouseEvent) => {
    e.stopPropagation() // 阻止事件冒泡
    setEditingCategory(category)
    setFormData({
      name: category.name,
      description: category.description || ''
    })
    setShowForm(true)
  }

  const handleCategoryClick = (category: Category) => {
    router.push(`/files?categoryId=${category.id}`)
  }

  const handleCancel = () => {
    setFormData({ name: '', description: '' })
    setShowForm(false)
    setEditingCategory(null)
  }

  // 获取文件类型分类列表
  const getFileTypeCategories = (): FileTypeCategory[] => {
    if (!fileStats) return []
    
    return [
      {
        id: 'total',
        name: '总文档数',
        type: 'total',
        count: fileStats.total,
        icon: File,
        color: 'bg-gray-500'
      },
      {
        id: 'images',
        name: '图片',
        type: 'images',
        count: fileStats.images,
        icon: Image,
        color: 'bg-green-500'
      },
      {
        id: 'documents',
        name: '文档',
        type: 'documents',
        count: fileStats.documents,
        icon: FileText,
        color: 'bg-blue-500'
      },
      {
        id: 'videos',
        name: '视频',
        type: 'videos',
        count: fileStats.videos,
        icon: Video,
        color: 'bg-purple-500'
      },
      {
        id: 'audio',
        name: '音频',
        type: 'audio',
        count: fileStats.audio,
        icon: Music,
        color: 'bg-orange-500'
      },
      {
        id: 'others',
        name: '其他',
        type: 'others',
        count: fileStats.others,
        icon: File,
        color: 'bg-gray-500'
      }
    ]
  }

  // 处理文件类型分类点击
  const handleFileTypeCategoryClick = (fileType: string) => {
    if (fileType === 'total') {
      router.push('/files')
    } else {
      router.push(`/files?type=${fileType}`)
    }
  }

  // 处理文件类型导出
  const handleFileTypeExport = async (fileType: string, e: React.MouseEvent) => {
    e.stopPropagation()
    
    const fileTypeCategory = getFileTypeCategories().find(cat => cat.type === fileType)
    if (!fileTypeCategory || fileTypeCategory.count === 0) {
      alert('该类型下没有文件可导出')
      return
    }

    if (fileType === 'total') {
      alert('请选择具体的文件类型进行导出')
      return
    }

    if (!confirm(`确定要导出 ${fileTypeCategory.name} 下的 ${fileTypeCategory.count} 个文件吗？`)) {
      return
    }

    setExportingFileTypes(prev => new Set(prev).add(fileType))

    try {
      const response = await fetch('/api/files/export-by-type', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          fileType,
          options: {
            fileNameFormat: 'original'
          }
        })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || '创建导出任务失败')
      }

      const { taskId } = await response.json()
      router.push(`/export/${taskId}`)
      
    } catch (error) {
      console.error('Export file type error:', error)
      alert(error instanceof Error ? error.message : '导出失败，请稍后重试')
    } finally {
      setExportingFileTypes(prev => {
        const newSet = new Set(prev)
        newSet.delete(fileType)
        return newSet
      })
    }
  }

  const handleExport = async (category: Category, e: React.MouseEvent) => {
    e.stopPropagation() // 阻止事件冒泡
    
    if (category._count.files === 0) {
      alert('该分类下没有文件可导出')
      return
    }

    if (!confirm(`确定要导出分类 "${category.name}" 下的 ${category._count.files} 个文件吗？`)) {
      return
    }

    // 添加到导出中的分类集合
    setExportingCategories(prev => new Set(prev).add(category.id))

    try {
      // 创建导出任务
      const response = await fetch(`/api/categories/${category.id}/export`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          options: {
            fileNameFormat: 'original'
          }
        })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || '创建导出任务失败')
      }

      const { taskId } = await response.json()
      
      // 跳转到导出进度页面
      router.push(`/export/${taskId}`)
      
    } catch (error) {
      console.error('Export error:', error)
      alert(error instanceof Error ? error.message : '导出失败，请稍后重试')
    } finally {
      // 从导出中的分类集合中移除
      setExportingCategories(prev => {
        const newSet = new Set(prev)
        newSet.delete(category.id)
        return newSet
      })
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 页面标题和操作栏 */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
            <h1 className="text-2xl font-bold text-gray-900">分类管理</h1>
            <Button
              onClick={() => setShowForm(true)}
              className="mt-4 sm:mt-0"
            >
              <Plus className="h-4 w-4 mr-2" />
              新建分类
            </Button>
          </div>
          
          <p className="text-gray-600">
            管理您的文件分类，帮助更好地组织和查找文件。
          </p>
        </div>

        {/* 文件类型统计 */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-gray-900">文件类型统计</h2>
            <div className="text-sm text-gray-500">
              按文件类型查看和导出文件
            </div>
          </div>
          
          {statsLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {getFileTypeCategories().map((fileTypeCategory) => {
                const IconComponent = fileTypeCategory.icon
                return (
                  <div
                    key={fileTypeCategory.id}
                    className="border border-gray-200 rounded-lg p-4 hover:shadow-md hover:border-blue-300 transition-all duration-200 cursor-pointer group"
                    onClick={() => handleFileTypeCategoryClick(fileTypeCategory.type)}
                  >
                    <div className="flex flex-col items-center text-center space-y-2">
                      <div className={`w-12 h-12 rounded-full ${fileTypeCategory.color} flex items-center justify-center group-hover:scale-110 transition-transform duration-200`}>
                        <IconComponent className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <div className="text-2xl font-bold text-gray-900 group-hover:text-blue-600 transition-colors">
                          {fileTypeCategory.count}
                        </div>
                        <div className="text-sm text-gray-600 group-hover:text-blue-600 transition-colors">
                          {fileTypeCategory.name}
                        </div>
                      </div>
                      {fileTypeCategory.type !== 'total' && (
                        <Button
                          onClick={(e) => handleFileTypeExport(fileTypeCategory.type, e)}
                          disabled={fileTypeCategory.count === 0 || exportingFileTypes.has(fileTypeCategory.type)}
                          className={`w-full text-xs transition-all duration-200 ${
                            fileTypeCategory.count === 0
                              ? 'bg-gray-100 text-gray-400 cursor-not-allowed hover:bg-gray-100'
                              : 'bg-green-500 hover:bg-green-600 text-white hover:scale-105 shadow-sm hover:shadow-md'
                          }`}
                          variant={fileTypeCategory.count === 0 ? "outline" : "default"}
                          size="sm"
                        >
                          {exportingFileTypes.has(fileTypeCategory.type) ? (
                            <>
                              <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-1"></div>
                              导出中
                            </>
                          ) : (
                            <>
                              <Download className="h-3 w-3 mr-1" />
                              {fileTypeCategory.count === 0 ? '无文件' : '导出'}
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* 分类表单 */}
        {showForm && (
          <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">
              {editingCategory ? '编辑分类' : '新建分类'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">分类名称 *</Label>
                <Input
                  id="name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="请输入分类名称"
                  className="mt-1"
                  required
                />
              </div>
              
              <div>
                <Label htmlFor="description">分类描述</Label>
                <Input
                  id="description"
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="请输入分类描述（可选）"
                  className="mt-1"
                />
              </div>
              
              <div className="flex justify-end space-x-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancel}
                  disabled={submitting}
                >
                  取消
                </Button>
                <Button
                  type="submit"
                  disabled={submitting || !formData.name.trim()}
                >
                  {submitting ? '保存中...' : (editingCategory ? '更新' : '创建')}
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* 分类列表 */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : categories.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <Folder className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-500 mb-4">暂无分类</p>
            <Button onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4 mr-2" />
              创建第一个分类
            </Button>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-6">
              {categories.map((category) => (
                <div
                  key={category.id}
                  className="border border-gray-200 rounded-lg p-4 hover:shadow-lg hover:border-blue-300 transition-all duration-200 cursor-pointer group"
                  onClick={() => handleCategoryClick(category)}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center space-x-3 flex-1 min-w-0">
                      <div className="flex-shrink-0">
                        <Folder className="h-8 w-8 text-blue-500 group-hover:text-blue-600 transition-colors" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-medium text-gray-900 truncate group-hover:text-blue-600 transition-colors">
                          {category.name}
                        </h3>
                        {category.description && (
                          <p className="text-sm text-gray-500 mt-1">
                            {category.description}
                          </p>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2 opacity-90 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => handleExport(category, e)}
                        className={`transition-all duration-200 hover:scale-105 ${
                          category._count.files === 0
                            ? 'text-gray-400 cursor-not-allowed hover:bg-gray-50'
                            : 'text-gray-600 hover:text-green-600 hover:bg-green-50'
                        }`}
                        disabled={category._count.files === 0 || exportingCategories.has(category.id)}
                        title={category._count.files === 0 ? '该分类下没有文件可导出' : '导出分类文件'}
                      >
                        {exportingCategories.has(category.id) ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-600"></div>
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => handleEdit(category, e)}
                        className="hover:bg-blue-50 text-gray-600 hover:text-blue-600 transition-all duration-200 hover:scale-105"
                        title="编辑分类"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => handleDelete(category, e)}
                        className={`transition-all duration-200 hover:scale-105 ${
                          category._count.files > 0 
                            ? 'text-gray-400 cursor-not-allowed hover:bg-gray-50' 
                            : 'text-gray-600 hover:text-red-600 hover:bg-red-50'
                        }`}
                        disabled={category._count.files > 0}
                        title={category._count.files > 0 ? `该分类下有 ${category._count.files} 个文件，无法删除` : "删除分类"}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
                    <span>{category._count.files} 个文件</span>
                    <span>{new Date(category.createdAt).toLocaleDateString()}</span>
                  </div>
                  
                  {/* 导出按钮区域 */}
                  <div className="border-t pt-3 mt-3">
                    <Button
                      onClick={(e) => handleExport(category, e)}
                      disabled={category._count.files === 0 || exportingCategories.has(category.id)}
                      className={`w-full transition-all duration-200 ${
                        category._count.files === 0
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed hover:bg-gray-100'
                          : 'bg-green-500 hover:bg-green-600 text-white hover:scale-105 shadow-md hover:shadow-lg'
                      }`}
                      variant={category._count.files === 0 ? "outline" : "default"}
                    >
                      {exportingCategories.has(category.id) ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          导出中...
                        </>
                      ) : (
                        <>
                          <Download className="h-4 w-4 mr-2" />
                          {category._count.files === 0 ? '无文件可导出' : '导出分类文件'}
                        </>
                      )}
                    </Button>
                    <div className="text-center mt-2">
                      <div className="text-xs text-gray-400 group-hover:text-blue-500 transition-colors">
                        点击查看该分类下的文件
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}