'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import { 
  Activity, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Clock, 
  RefreshCw, 
  Play, 
  Pause, 
  FileText,
  TrendingUp,
  Settings
} from 'lucide-react'
import Link from 'next/link'

interface SyncStatus {
  overview: {
    totalFiles: number
    syncedFiles: number
    pendingFiles: number
    conflictFiles: number
    failedFiles: number
    noSourceFiles: number
    syncedPercentage: number
  }
  lastSync: {
    lastSyncAt: string | null
    timeSinceLastSync: number | null
  }
  settings: {
    autoSyncEnabled: boolean
    syncFrequency: number
    conflictStrategy: string
    monitoredPathsCount: number
  }
  runtime: {
    isRunning: boolean
    queueSize: number
  }
  recent24h: {
    success: number
    failed: number
    conflict: number
    skipped: number
  }
  details?: {
    recentLogs: Array<{
      id: string
      fileId: string
      fileName: string
      syncType: string
      status: string
      message: string
      createdAt: string
    }>
    filesNeedingSync: Array<{
      id: string
      filename: string
      originalName: string
      syncStatus: string
      lastSyncAt: string | null
      sourceModifiedAt: string | null
    }>
    conflictFiles: Array<{
      id: string
      filename: string
      originalName: string
      size: number
      lastSyncAt: string | null
      sourceModifiedAt: string | null
      systemModifiedAt: string
    }>
    monitoredPaths: string[]
  }
}

export default function SyncStatusPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [operating, setOperating] = useState(false)

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin')
      return
    }

    if (status === 'authenticated') {
      fetchSyncStatus()
      // 设置定时刷新
      const interval = setInterval(fetchSyncStatus, 30000) // 每30秒刷新
      return () => clearInterval(interval)
    }
  }, [status, router])

  const fetchSyncStatus = async (detailed = true) => {
    try {
      setRefreshing(true)
      const response = await fetch(`/api/sync/status?detailed=${detailed}`)
      if (response.ok) {
        const data = await response.json()
        setSyncStatus(data)
      } else {
        toast.error('获取同步状态失败')
      }
    } catch (error) {
      console.error('获取同步状态失败:', error)
      toast.error('获取同步状态失败')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const performSyncOperation = async (action: string, fileIds?: string[]) => {
    setOperating(true)
    try {
      const response = await fetch('/api/sync/status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action, fileIds })
      })

      if (response.ok) {
        const result = await response.json()
        toast.success(result.message)
        fetchSyncStatus() // 刷新状态
      } else {
        const error = await response.json()
        toast.error(error.error || '操作失败')
      }
    } catch (error) {
      console.error('同步操作失败:', error)
      toast.error('同步操作失败')
    } finally {
      setOperating(false)
    }
  }

  const formatTimeAgo = (timestamp: string | null) => {
    if (!timestamp) return '从未同步'
    
    const now = new Date().getTime()
    const time = new Date(timestamp).getTime()
    const diff = now - time
    
    const minutes = Math.floor(diff / (1000 * 60))
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))
    
    if (days > 0) return `${days}天前`
    if (hours > 0) return `${hours}小时前`
    if (minutes > 0) return `${minutes}分钟前`
    return '刚刚'
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'synced': return 'bg-green-100 text-green-800'
      case 'pending': return 'bg-yellow-100 text-yellow-800'
      case 'conflict': return 'bg-red-100 text-red-800'
      case 'failed': return 'bg-red-100 text-red-800'
      case 'success': return 'bg-green-100 text-green-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'synced':
      case 'success':
        return <CheckCircle className="h-4 w-4" />
      case 'pending':
        return <Clock className="h-4 w-4" />
      case 'conflict':
      case 'failed':
        return <XCircle className="h-4 w-4" />
      default:
        return <AlertTriangle className="h-4 w-4" />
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

  if (!syncStatus) {
    return (
      <div className="container mx-auto py-8">
        <div className="text-center">
          <p className="text-gray-600">无法获取同步状态</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {/* 页面标题和操作 */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Activity className="h-8 w-8 text-blue-600" />
            <div>
              <h1 className="text-3xl font-bold text-gray-900">同步状态</h1>
              <p className="text-gray-600 mt-1">监控文件同步状态和操作历史</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => fetchSyncStatus()}
              disabled={refreshing}
              className="flex items-center gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              刷新
            </Button>
            <Link href="/sync/settings">
              <Button variant="outline" className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                设置
              </Button>
            </Link>
          </div>
        </div>

        {/* 概览卡片 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">总文件数</p>
                  <p className="text-2xl font-bold text-gray-900">{syncStatus.overview.totalFiles}</p>
                </div>
                <FileText className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">已同步</p>
                  <p className="text-2xl font-bold text-green-600">{syncStatus.overview.syncedFiles}</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
              <div className="mt-2">
                <Progress value={syncStatus.overview.syncedPercentage} className="h-2" />
                <p className="text-xs text-gray-500 mt-1">{syncStatus.overview.syncedPercentage}% 完成</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">待同步</p>
                  <p className="text-2xl font-bold text-yellow-600">{syncStatus.overview.pendingFiles}</p>
                </div>
                <Clock className="h-8 w-8 text-yellow-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">冲突文件</p>
                  <p className="text-2xl font-bold text-red-600">{syncStatus.overview.conflictFiles}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-red-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 状态信息和操作 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle>同步信息</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">自动同步状态</span>
                <Badge variant={syncStatus.settings.autoSyncEnabled ? 'default' : 'secondary'}>
                  {syncStatus.settings.autoSyncEnabled ? '已启用' : '已禁用'}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">最后同步时间</span>
                <span className="text-sm font-medium">
                  {formatTimeAgo(syncStatus.lastSync.lastSyncAt)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">监控路径数量</span>
                <span className="text-sm font-medium">{syncStatus.settings.monitoredPathsCount}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">冲突处理策略</span>
                <span className="text-sm font-medium">
                  {syncStatus.settings.conflictStrategy === 'manual' ? '手动处理' :
                   syncStatus.settings.conflictStrategy === 'source_wins' ? '源文件优先' : '系统文件优先'}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>最近24小时统计</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">{syncStatus.recent24h.success}</div>
                  <div className="text-sm text-gray-600">成功</div>
                </div>
                <div className="text-center p-3 bg-red-50 rounded-lg">
                  <div className="text-2xl font-bold text-red-600">{syncStatus.recent24h.failed}</div>
                  <div className="text-sm text-gray-600">失败</div>
                </div>
                <div className="text-center p-3 bg-yellow-50 rounded-lg">
                  <div className="text-2xl font-bold text-yellow-600">{syncStatus.recent24h.conflict}</div>
                  <div className="text-sm text-gray-600">冲突</div>
                </div>
                <div className="text-center p-3 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-gray-600">{syncStatus.recent24h.skipped}</div>
                  <div className="text-sm text-gray-600">跳过</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 操作按钮 */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>同步操作</CardTitle>
            <CardDescription>执行各种同步操作</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => performSyncOperation('sync_all_pending')}
                disabled={operating || syncStatus.overview.pendingFiles === 0}
                className="flex items-center gap-2"
              >
                <Play className="h-4 w-4" />
                同步所有待同步文件
              </Button>
              <Button
                variant="outline"
                onClick={() => performSyncOperation('detect_changes')}
                disabled={operating}
                className="flex items-center gap-2"
              >
                <RefreshCw className="h-4 w-4" />
                检测文件变更
              </Button>
              <Button
                variant="outline"
                onClick={() => performSyncOperation(
                  syncStatus.runtime.isRunning ? 'stop_monitoring' : 'start_monitoring'
                )}
                disabled={operating}
                className="flex items-center gap-2"
              >
                {syncStatus.runtime.isRunning ? (
                  <><Pause className="h-4 w-4" />停止监控</>
                ) : (
                  <><Play className="h-4 w-4" />启动监控</>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 详细信息标签页 */}
        {syncStatus.details && (
          <Tabs defaultValue="logs" className="space-y-6">
            <TabsList>
              <TabsTrigger value="logs">最近日志</TabsTrigger>
              <TabsTrigger value="pending">待同步文件</TabsTrigger>
              <TabsTrigger value="conflicts">冲突文件</TabsTrigger>
            </TabsList>

            <TabsContent value="logs">
              <Card>
                <CardHeader>
                  <CardTitle>最近同步日志</CardTitle>
                </CardHeader>
                <CardContent>
                  {syncStatus.details.recentLogs.length > 0 ? (
                    <div className="space-y-3">
                      {syncStatus.details.recentLogs.map((log) => (
                        <div key={log.id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div className="flex items-center gap-3">
                            {getStatusIcon(log.status)}
                            <div>
                              <p className="font-medium">{log.fileName}</p>
                              <p className="text-sm text-gray-600">{log.message}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <Badge className={getStatusColor(log.status)}>
                              {log.status}
                            </Badge>
                            <p className="text-xs text-gray-500 mt-1">
                              {formatTimeAgo(log.createdAt)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>暂无同步日志</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="pending">
              <Card>
                <CardHeader>
                  <CardTitle>待同步文件</CardTitle>
                </CardHeader>
                <CardContent>
                  {syncStatus.details.filesNeedingSync.length > 0 ? (
                    <div className="space-y-3">
                      {syncStatus.details.filesNeedingSync.map((file) => (
                        <div key={file.id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div>
                            <p className="font-medium">{file.originalName}</p>
                            <p className="text-sm text-gray-600">文件名: {file.filename}</p>
                          </div>
                          <div className="text-right">
                            <Badge className={getStatusColor(file.syncStatus)}>
                              {file.syncStatus}
                            </Badge>
                            <p className="text-xs text-gray-500 mt-1">
                              {file.sourceModifiedAt ? formatTimeAgo(file.sourceModifiedAt) : '未知'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <CheckCircle className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>所有文件都已同步</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="conflicts">
              <Card>
                <CardHeader>
                  <CardTitle>冲突文件</CardTitle>
                </CardHeader>
                <CardContent>
                  {syncStatus.details.conflictFiles.length > 0 ? (
                    <div className="space-y-3">
                      {syncStatus.details.conflictFiles.map((file) => (
                        <div key={file.id} className="p-4 border rounded-lg bg-red-50">
                          <div className="flex items-center justify-between mb-2">
                            <p className="font-medium">{file.originalName}</p>
                            <Badge className="bg-red-100 text-red-800">
                              冲突
                            </Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <p className="text-gray-600">系统文件修改时间:</p>
                              <p>{formatTimeAgo(file.systemModifiedAt)}</p>
                            </div>
                            <div>
                              <p className="text-gray-600">源文件修改时间:</p>
                              <p>{file.sourceModifiedAt ? formatTimeAgo(file.sourceModifiedAt) : '未知'}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <CheckCircle className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>没有冲突文件</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </div>
    </div>
  )
}