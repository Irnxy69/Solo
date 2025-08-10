'use client'

import { useState, useRef, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Upload, X, File, Image as ImageIcon, Video, Music, FileText } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Label } from '@/components/ui/Label'
import { formatFileSize } from '@/lib/utils'

interface UploadFile {
  file: File
  id: string
  preview?: string
}

interface Category {
  id: string
  name: string
  description?: string
  _count: {
    files: number
  }
}

export default function UploadPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const [files, setFiles] = useState<UploadFile[]>([])
  const [uploading, setUploading] = useState(false)
  const [categoryId, setCategoryId] = useState('')
  const [tags, setTags] = useState('')
  const [dragActive, setDragActive] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [loadingCategories, setLoadingCategories] = useState(true)

  // 获取分类列表
  useEffect(() => {
    const fetchCategories = async () => {
      if (!session?.user?.id) return
      
      try {
        const response = await fetch('/api/categories')
        if (response.ok) {
          const data = await response.json()
          setCategories(data.categories || [])
        } else {
          console.error('Failed to fetch categories')
        }
      } catch (error) {
        console.error('Error fetching categories:', error)
      } finally {
        setLoadingCategories(false)
      }
    }

    fetchCategories()
  }, [session?.user?.id])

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

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return <ImageIcon className="h-8 w-8 text-blue-500" />
    if (mimeType.startsWith('video/')) return <Video className="h-8 w-8 text-purple-500" />
    if (mimeType.startsWith('audio/')) return <Music className="h-8 w-8 text-green-500" />
    if (mimeType.includes('text') || mimeType.includes('document')) return <FileText className="h-8 w-8 text-orange-500" />
    return <File className="h-8 w-8 text-gray-500" />
  }

  const handleFileSelect = (selectedFiles: FileList) => {
    const newFiles: UploadFile[] = []
    
    Array.from(selectedFiles).forEach((file) => {
      const id = Math.random().toString(36).substr(2, 9)
      const uploadFile: UploadFile = { file, id }
      
      // 为图片生成预览
      if (file.type.startsWith('image/')) {
        const reader = new FileReader()
        reader.onload = (e) => {
          uploadFile.preview = e.target?.result as string
          setFiles(prev => prev.map(f => f.id === id ? uploadFile : f))
        }
        reader.readAsDataURL(file)
      }
      
      newFiles.push(uploadFile)
    })
    
    setFiles(prev => [...prev, ...newFiles])
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files)
    }
  }

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id))
  }

  const handleUpload = async () => {
    if (files.length === 0) return
    
    setUploading(true)
    
    try {
      for (const uploadFile of files) {
        const formData = new FormData()
        formData.append('file', uploadFile.file)
        if (categoryId) formData.append('categoryId', categoryId)
        if (tags) formData.append('tags', tags)
        
        const response = await fetch('/api/files/upload', {
          method: 'POST',
          body: formData
        })
        
        if (!response.ok) {
          const error = await response.json()
          throw new Error(error.error || '上传失败')
        }
      }
      
      // 上传成功，清空文件列表
      setFiles([])
      setTags('')
      setCategoryId('')
      
      // 设置localStorage标记，通知仪表盘刷新数据
      localStorage.setItem('fileUploaded', 'true')
      
      alert('文件上传成功！')
      router.push('/dashboard')
    } catch (error) {
      console.error('Upload error:', error)
      alert(error instanceof Error ? error.message : '上传失败，请重试')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">文件上传</h1>
          
          {/* 拖拽上传区域 */}
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragActive
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-300 hover:border-gray-400'
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-lg font-medium text-gray-900 mb-2">
              拖拽文件到此处或
              <button
                type="button"
                className="text-blue-600 hover:text-blue-500 ml-1"
                onClick={() => fileInputRef.current?.click()}
              >
                点击选择文件
              </button>
            </p>
            <p className="text-sm text-gray-500">支持多文件上传，单个文件最大 10MB</p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && handleFileSelect(e.target.files)}
            />
          </div>

          {/* 文件列表 */}
          {files.length > 0 && (
            <div className="mt-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">待上传文件</h3>
              <div className="space-y-3">
                {files.map((uploadFile) => (
                  <div key={uploadFile.id} className="flex items-center p-3 bg-gray-50 rounded-lg">
                    <div className="flex-shrink-0 mr-3">
                      {uploadFile.preview ? (
                        <Image
                          src={uploadFile.preview}
                          alt={uploadFile.file.name}
                          width={48}
                          height={48}
                          className="h-12 w-12 object-cover rounded"
                        />
                      ) : (
                        getFileIcon(uploadFile.file.type)
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {uploadFile.file.name}
                      </p>
                      <p className="text-sm text-gray-500">
                        {formatFileSize(uploadFile.file.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(uploadFile.id)}
                      className="flex-shrink-0 ml-3 text-gray-400 hover:text-gray-600"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 上传选项 */}
          {files.length > 0 && (
            <div className="mt-6 space-y-4">
              <div>
                <Label htmlFor="category">选择分类</Label>
                {loadingCategories ? (
                  <div className="mt-1 p-2 border rounded-md bg-gray-50">
                    <div className="animate-pulse text-sm text-gray-500">加载分类中...</div>
                  </div>
                ) : (
                  <select
                    id="category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">请选择分类（可选）</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name} ({category._count.files} 个文件)
                      </option>
                    ))}
                  </select>
                )}
              </div>
              
              <div>
                <Label htmlFor="tags">标签（用逗号分隔）</Label>
                <Input
                  id="tags"
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="例如：工作, 重要, 项目"
                  className="mt-1"
                />
              </div>
              
              <div className="flex justify-end space-x-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setFiles([])
                    setCategoryId('')
                    setTags('')
                  }}
                  disabled={uploading}
                >
                  清空列表
                </Button>
                <Button
                  onClick={handleUpload}
                  disabled={uploading}
                >
                  {uploading ? '上传中...' : `上传 ${files.length} 个文件`}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}