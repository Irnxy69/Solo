'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/Input'
import { Label } from '@/components/ui/Label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { Settings, FolderOpen, Plus, X, Save, RotateCcw } from 'lucide-react'

interface SyncSettings {
  autoSyncEnabled: boolean
  syncFrequency: number
  conflictStrategy: 'manual' | 'source_wins' | 'system_wins'
  monitoredPaths: string[]
}

export default function SyncSettingsPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [settings, setSettings] = useState<SyncSettings>({
    autoSyncEnabled: false,
    syncFrequency: 300,
    conflictStrategy: 'manual',
    monitoredPaths: []
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [newPath, setNewPath] = useState('')

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin')
      return
    }

    if (status === 'authenticated') {
      fetchSettings()
    }
  }, [status, router])

  const fetchSettings = async () => {
    try {
      const response = await fetch('/api/sync/settings')
      if (response.ok) {
        const data = await response.json()
        setSettings(data)
      } else {
        toast.error('获取同步设置失败')
      }
    } catch (error) {
      console.error('获取同步设置失败:', error)
      toast.error('获取同步设置失败')
    } finally {
      setLoading(false)
    }
  }

  const saveSettings = async () => {
    setSaving(true)
    try {
      const response = await fetch('/api/sync/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(settings)
      })

      if (response.ok) {
        toast.success('同步设置已保存')
      } else {
        const error = await response.json()
        toast.error(error.error || '保存设置失败')
      }
    } catch (error) {
      console.error('保存设置失败:', error)
      toast.error('保存设置失败')
    } finally {
      setSaving(false)
    }
  }

  const resetSettings = async () => {
    try {
      const response = await fetch('/api/sync/settings', {
        method: 'DELETE'
      })

      if (response.ok) {
        setSettings({
          autoSyncEnabled: false,
          syncFrequency: 300,
          conflictStrategy: 'manual',
          monitoredPaths: []
        })
        toast.success('设置已重置为默认值')
      } else {
        toast.error('重置设置失败')
      }
    } catch (error) {
      console.error('重置设置失败:', error)
      toast.error('重置设置失败')
    }
  }

  const addMonitoredPath = () => {
    if (newPath.trim() && !settings.monitoredPaths.includes(newPath.trim())) {
      setSettings(prev => ({
        ...prev,
        monitoredPaths: [...prev.monitoredPaths, newPath.trim()]
      }))
      setNewPath('')
    }
  }

  const removeMonitoredPath = (path: string) => {
    setSettings(prev => ({
      ...prev,
      monitoredPaths: prev.monitoredPaths.filter(p => p !== path)
    }))
  }

  const selectFolder = async () => {
    try {
      // 使用文件选择器API（如果支持）
      if ('showDirectoryPicker' in window) {
        const dirHandle = await (window as any).showDirectoryPicker()
        const path = dirHandle.name // 简化处理，实际应该获取完整路径
        if (path && !settings.monitoredPaths.includes(path)) {
          setSettings(prev => ({
            ...prev,
            monitoredPaths: [...prev.monitoredPaths, path]
          }))
        }
      } else {
        toast.error('您的浏览器不支持文件夹选择功能，请手动输入路径')
      }
    } catch (error) {
      console.error('选择文件夹失败:', error)
    }
  }

  if (status === 'loading' || loading) {
    return (
      <div className="container mx-auto py-8">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <Settings className="h-8 w-8 text-blue-600" />
          <div>
            <h1 className="text-3xl font-bold text-gray-900">文件同步设置</h1>
            <p className="text-gray-600 mt-1">配置文件自动同步和监控选项</p>
          </div>
        </div>

        <div className="space-y-6">
          {/* 基本设置 */}
          <Card>
            <CardHeader>
              <CardTitle>基本设置</CardTitle>
              <CardDescription>
                配置文件同步的基本选项
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* 自动同步开关 */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-base font-medium">启用自动同步</Label>
                  <p className="text-sm text-gray-600">
                    当检测到源文件变更时自动同步到系统
                  </p>
                </div>
                <Switch
                  checked={settings.autoSyncEnabled}
                  onCheckedChange={(checked) => 
                    setSettings(prev => ({ ...prev, autoSyncEnabled: checked }))
                  }
                />
              </div>

              {/* 同步频率 */}
              <div className="space-y-2">
                <Label htmlFor="syncFrequency" className="text-base font-medium">
                  同步检查频率（秒）
                </Label>
                <Input
                  id="syncFrequency"
                  type="number"
                  min="60"
                  max="3600"
                  value={settings.syncFrequency}
                  onChange={(e) => 
                    setSettings(prev => ({ 
                      ...prev, 
                      syncFrequency: parseInt(e.target.value) || 300 
                    }))
                  }
                  className="max-w-xs"
                />
                <p className="text-sm text-gray-600">
                  系统每隔指定时间检查一次文件变更（最小60秒）
                </p>
              </div>

              {/* 冲突处理策略 */}
              <div className="space-y-2">
                <Label className="text-base font-medium">冲突处理策略</Label>
                <Select
                  value={settings.conflictStrategy}
                  onValueChange={(value: 'manual' | 'source_wins' | 'system_wins') => 
                    setSettings(prev => ({ ...prev, conflictStrategy: value }))
                  }
                >
                  <SelectTrigger className="max-w-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">手动处理</SelectItem>
                    <SelectItem value="source_wins">源文件优先</SelectItem>
                    <SelectItem value="system_wins">系统文件优先</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-gray-600">
                  当源文件和系统文件都被修改时的处理方式
                </p>
              </div>
            </CardContent>
          </Card>

          {/* 监控路径 */}
          <Card>
            <CardHeader>
              <CardTitle>监控路径</CardTitle>
              <CardDescription>
                添加需要监控的文件夹路径，系统将自动检测这些路径下的文件变更
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 添加路径 */}
              <div className="flex gap-2">
                <Input
                  placeholder="输入文件夹路径，如：/Users/username/Documents"
                  value={newPath}
                  onChange={(e) => setNewPath(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && addMonitoredPath()}
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={selectFolder}
                  className="shrink-0"
                >
                  <FolderOpen className="h-4 w-4 mr-2" />
                  选择
                </Button>
                <Button
                  type="button"
                  onClick={addMonitoredPath}
                  disabled={!newPath.trim()}
                  className="shrink-0"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  添加
                </Button>
              </div>

              {/* 路径列表 */}
              {settings.monitoredPaths.length > 0 ? (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">已监控的路径：</Label>
                  <div className="space-y-2">
                    {settings.monitoredPaths.map((path, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <span className="text-sm font-mono text-gray-700">{path}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeMonitoredPath(path)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <FolderOpen className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>暂无监控路径</p>
                  <p className="text-sm">添加路径后系统将自动监控文件变更</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 状态信息 */}
          <Card>
            <CardHeader>
              <CardTitle>当前状态</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">
                    {settings.autoSyncEnabled ? '已启用' : '已禁用'}
                  </div>
                  <div className="text-sm text-gray-600">自动同步</div>
                </div>
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">
                    {settings.monitoredPaths.length}
                  </div>
                  <div className="text-sm text-gray-600">监控路径</div>
                </div>
                <div className="text-center p-4 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-purple-600">
                    {Math.floor(settings.syncFrequency / 60)}分钟
                  </div>
                  <div className="text-sm text-gray-600">检查间隔</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 操作按钮 */}
          <div className="flex gap-4 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={resetSettings}
              className="flex items-center gap-2"
            >
              <RotateCcw className="h-4 w-4" />
              重置为默认
            </Button>
            <Button
              type="button"
              onClick={saveSettings}
              disabled={saving}
              className="flex items-center gap-2"
            >
              {saving ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving ? '保存中...' : '保存设置'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}