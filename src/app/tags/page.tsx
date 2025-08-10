'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Plus, Edit, Trash2, Tag, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Label } from '@/components/ui/Label'

interface TagItem {
  id: string
  name: string
  createdAt: string
  _count: {
    files: number
  }
}

interface TagFormData {
  name: string
}

export default function TagsPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  
  const [tags, setTags] = useState<TagItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingTag, setEditingTag] = useState<TagItem | null>(null)
  const [formData, setFormData] = useState<TagFormData>({ name: '' })
  const [submitting, setSubmitting] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const fetchTags = async (search = '') => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (search) params.append('search', search)
      
      const response = await fetch(`/api/tags?${params}`)
      if (!response.ok) throw new Error('获取标签列表失败')
      
      const data = await response.json()
      setTags(data.tags)
    } catch (error) {
      console.error('Fetch tags error:', error)
      alert('获取标签列表失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (session) {
      fetchTags()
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

  const handleSearch = () => {
    fetchTags(searchQuery)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name.trim()) return
    
    setSubmitting(true)
    
    try {
      const url = editingTag 
        ? `/api/tags?id=${editingTag.id}`
        : '/api/tags'
      
      const method = editingTag ? 'PUT' : 'POST'
      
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
      
      // 重新获取标签列表
      await fetchTags(searchQuery)
      
      // 重置表单
      setFormData({ name: '' })
      setShowForm(false)
      setEditingTag(null)
      
      alert(editingTag ? '标签更新成功' : '标签创建成功')
    } catch (error) {
      console.error('Submit error:', error)
      alert(error instanceof Error ? error.message : '操作失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEdit = (tag: TagItem) => {
    setEditingTag(tag)
    setFormData({ name: tag.name })
    setShowForm(true)
  }

  const handleDelete = async (tag: TagItem) => {
    if (!confirm(`确定要删除标签 "${tag.name}" 吗？\n\n删除后，所有使用此标签的文件将失去该标签关联。`)) return
    
    try {
      const response = await fetch(`/api/tags?id=${tag.id}`, {
        method: 'DELETE'
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || '删除失败')
      }
      
      await fetchTags(searchQuery)
      alert('标签删除成功')
    } catch (error) {
      console.error('Delete error:', error)
      alert(error instanceof Error ? error.message : '删除失败')
    }
  }

  const handleCancel = () => {
    setFormData({ name: '' })
    setShowForm(false)
    setEditingTag(null)
  }

  const getTagColor = (index: number) => {
    const colors = [
      'bg-blue-100 text-blue-800',
      'bg-green-100 text-green-800',
      'bg-yellow-100 text-yellow-800',
      'bg-red-100 text-red-800',
      'bg-purple-100 text-purple-800',
      'bg-pink-100 text-pink-800',
      'bg-indigo-100 text-indigo-800',
      'bg-gray-100 text-gray-800'
    ]
    return colors[index % colors.length]
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* 页面标题和操作栏 */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
            <h1 className="text-2xl font-bold text-gray-900">标签管理</h1>
            <Button
              onClick={() => setShowForm(true)}
              className="mt-4 sm:mt-0"
            >
              <Plus className="h-4 w-4 mr-2" />
              新建标签
            </Button>
          </div>
          
          <p className="text-gray-600 mb-4">
            管理您的文件标签，通过标签可以快速筛选和查找相关文件。
          </p>
          
          {/* 搜索栏 */}
          <div className="flex gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  type="text"
                  placeholder="搜索标签名称..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  className="pl-10"
                />
              </div>
            </div>
            <Button onClick={handleSearch}>
              搜索
            </Button>
          </div>
        </div>

        {/* 标签表单 */}
        {showForm && (
          <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">
              {editingTag ? '编辑标签' : '新建标签'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">标签名称 *</Label>
                <Input
                  id="name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="请输入标签名称"
                  className="mt-1"
                  maxLength={30}
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  标签名称不能超过30个字符
                </p>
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
                  {submitting ? '保存中...' : (editingTag ? '更新' : '创建')}
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* 标签列表 */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : tags.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <Tag className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-500 mb-4">
              {searchQuery ? '未找到匹配的标签' : '暂无标签'}
            </p>
            {!searchQuery && (
              <Button onClick={() => setShowForm(true)}>
                <Plus className="h-4 w-4 mr-2" />
                创建第一个标签
              </Button>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <div className="p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {tags.map((tag, index) => (
                  <div
                    key={tag.id}
                    className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center space-x-3 flex-1 min-w-0">
                        <div className="flex-shrink-0">
                          <Tag className="h-5 w-5 text-gray-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${getTagColor(index)}`}>
                            {tag.name}
                          </span>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-1 ml-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(tag)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(tag)}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between text-sm text-gray-500 mb-3">
                      <span>{tag._count.files} 个文件</span>
                      <span>{new Date(tag.createdAt).toLocaleDateString()}</span>
                    </div>
                    
                    {tag._count.files > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push(`/files?tag=${tag.name}`)}
                        className="w-full"
                      >
                        <Search className="h-4 w-4 mr-2" />
                        查看文件
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}