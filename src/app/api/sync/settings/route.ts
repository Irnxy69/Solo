import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { FileSyncService } from '@/lib/services/FileSyncService'

// GET - 获取用户同步设置
export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const settings = await prisma.syncSetting.findUnique({
      where: { userId: session.user.id }
    })

    if (!settings) {
      // 如果没有设置，返回默认值
      return NextResponse.json({
        autoSyncEnabled: false,
        syncFrequency: 300, // 5分钟
        conflictStrategy: 'manual',
        monitoredPaths: []
      })
    }

    return NextResponse.json({
      autoSyncEnabled: settings.autoSyncEnabled,
      syncFrequency: settings.syncFrequency,
      conflictStrategy: settings.conflictStrategy,
      monitoredPaths: settings.monitoredPaths ? JSON.parse(settings.monitoredPaths) : []
    })
  } catch (error: any) {
    console.error('获取同步设置失败:', error)
    return NextResponse.json(
      { error: '获取同步设置失败' },
      { status: 500 }
    )
  }
}

// POST - 创建或更新用户同步设置
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const body = await request.json()
    const { autoSyncEnabled, syncFrequency, conflictStrategy, monitoredPaths } = body

    // 验证输入
    if (typeof autoSyncEnabled !== 'boolean') {
      return NextResponse.json(
        { error: 'autoSyncEnabled 必须是布尔值' },
        { status: 400 }
      )
    }

    if (syncFrequency && (typeof syncFrequency !== 'number' || syncFrequency < 60)) {
      return NextResponse.json(
        { error: 'syncFrequency 必须是大于等于60的数字' },
        { status: 400 }
      )
    }

    if (conflictStrategy && !['manual', 'source_wins', 'system_wins'].includes(conflictStrategy)) {
      return NextResponse.json(
        { error: 'conflictStrategy 必须是 manual, source_wins 或 system_wins' },
        { status: 400 }
      )
    }

    if (monitoredPaths && !Array.isArray(monitoredPaths)) {
      return NextResponse.json(
        { error: 'monitoredPaths 必须是数组' },
        { status: 400 }
      )
    }

    // 创建或更新设置
    const settings = await prisma.syncSetting.upsert({
      where: { userId: session.user.id },
      update: {
        autoSyncEnabled,
        syncFrequency: syncFrequency || 300,
        conflictStrategy: conflictStrategy || 'manual',
        monitoredPaths: monitoredPaths ? JSON.stringify(monitoredPaths) : null,
        updatedAt: new Date()
      },
      create: {
        userId: session.user.id,
        autoSyncEnabled,
        syncFrequency: syncFrequency || 300,
        conflictStrategy: conflictStrategy || 'manual',
        monitoredPaths: monitoredPaths ? JSON.stringify(monitoredPaths) : null
      }
    })

    // 如果启用了自动同步，启动文件监控
    const syncService = FileSyncService.getInstance()
    if (autoSyncEnabled && monitoredPaths?.length > 0) {
      await syncService.startWatching(session.user.id)
    } else {
      await syncService.stopWatching(session.user.id)
    }

    return NextResponse.json({
      message: '同步设置已保存',
      settings: {
        autoSyncEnabled: settings.autoSyncEnabled,
        syncFrequency: settings.syncFrequency,
        conflictStrategy: settings.conflictStrategy,
        monitoredPaths: settings.monitoredPaths ? JSON.parse(settings.monitoredPaths) : []
      }
    })
  } catch (error: any) {
    console.error('保存同步设置失败:', error)
    return NextResponse.json(
      { error: '保存同步设置失败' },
      { status: 500 }
    )
  }
}

// PUT - 更新特定的同步设置项
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const body = await request.json()
    const { field, value } = body

    if (!field) {
      return NextResponse.json(
        { error: '必须指定要更新的字段' },
        { status: 400 }
      )
    }

    const allowedFields = ['autoSyncEnabled', 'syncFrequency', 'conflictStrategy', 'monitoredPaths']
    if (!allowedFields.includes(field)) {
      return NextResponse.json(
        { error: '不允许更新的字段' },
        { status: 400 }
      )
    }

    // 验证值
    let updateData: any = {}
    switch (field) {
      case 'autoSyncEnabled':
        if (typeof value !== 'boolean') {
          return NextResponse.json(
            { error: 'autoSyncEnabled 必须是布尔值' },
            { status: 400 }
          )
        }
        updateData.autoSyncEnabled = value
        break
      case 'syncFrequency':
        if (typeof value !== 'number' || value < 60) {
          return NextResponse.json(
            { error: 'syncFrequency 必须是大于等于60的数字' },
            { status: 400 }
          )
        }
        updateData.syncFrequency = value
        break
      case 'conflictStrategy':
        if (!['manual', 'source_wins', 'system_wins'].includes(value)) {
          return NextResponse.json(
            { error: 'conflictStrategy 必须是 manual, source_wins 或 system_wins' },
            { status: 400 }
          )
        }
        updateData.conflictStrategy = value
        break
      case 'monitoredPaths':
        if (!Array.isArray(value)) {
          return NextResponse.json(
            { error: 'monitoredPaths 必须是数组' },
            { status: 400 }
          )
        }
        updateData.monitoredPaths = JSON.stringify(value)
        break
    }

    updateData.updatedAt = new Date()

    const settings = await prisma.syncSetting.upsert({
      where: { userId: session.user.id },
      update: updateData,
      create: {
        userId: session.user.id,
        autoSyncEnabled: field === 'autoSyncEnabled' ? value : false,
        syncFrequency: field === 'syncFrequency' ? value : 300,
        conflictStrategy: field === 'conflictStrategy' ? value : 'manual',
        monitoredPaths: field === 'monitoredPaths' ? JSON.stringify(value) : null
      }
    })

    // 如果更新了自动同步或监控路径，重新配置文件监控
    if (field === 'autoSyncEnabled' || field === 'monitoredPaths') {
      const syncService = FileSyncService.getInstance()
      const currentSettings = await prisma.syncSetting.findUnique({
        where: { userId: session.user.id }
      })
      
      if (currentSettings?.autoSyncEnabled && currentSettings.monitoredPaths) {
        const paths = JSON.parse(currentSettings.monitoredPaths)
        if (paths.length > 0) {
          await syncService.startWatching(session.user.id)
        } else {
          await syncService.stopWatching(session.user.id)
        }
      } else {
        await syncService.stopWatching(session.user.id)
      }
    }

    return NextResponse.json({
      message: '同步设置已更新',
      field,
      value: field === 'monitoredPaths' ? JSON.parse(settings.monitoredPaths || '[]') : settings[field as keyof typeof settings]
    })
  } catch (error: any) {
    console.error('更新同步设置失败:', error)
    return NextResponse.json(
      { error: '更新同步设置失败' },
      { status: 500 }
    )
  }
}

// DELETE - 重置同步设置为默认值
export async function DELETE() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    // 停止文件监控
    const syncService = FileSyncService.getInstance()
    await syncService.stopWatching(session.user.id)

    // 删除同步设置
    await prisma.syncSetting.deleteMany({
      where: { userId: session.user.id }
    })

    return NextResponse.json({
      message: '同步设置已重置为默认值'
    })
  } catch (error: any) {
    console.error('重置同步设置失败:', error)
    return NextResponse.json(
      { error: '重置同步设置失败' },
      { status: 500 }
    )
  }
}