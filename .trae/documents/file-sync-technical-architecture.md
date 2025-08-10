# 文件同步功能技术架构文档

## 1. 架构设计

```mermaid
graph TD
    A[用户浏览器] --> B[React 前端应用]
    B --> C[Next.js API 路由]
    C --> D[文件同步服务]
    C --> E[Prisma ORM]
    E --> F[SQLite 数据库]
    D --> G[文件系统监控]
    D --> H[文件哈希计算]
    D --> I[同步队列]
    G --> J[源文件目录]
    H --> K[uploads 目录]
    I --> L[后台任务处理器]

    subgraph "前端层"
        B
    end

    subgraph "API 层"
        C
    end

    subgraph "服务层"
        D
        G
        H
        I
        L
    end

    subgraph "数据层"
        E
        F
    end

    subgraph "文件系统"
        J
        K
    end
```

## 2. 技术描述

* 前端：React\@18 + Next.js\@14 + TypeScript + Tailwind CSS

* 后端：Next.js API Routes + Node.js

* 数据库：SQLite + Prisma ORM

* 文件监控：chokidar\@3 (跨平台文件系统监控)

* 哈希计算：crypto (Node.js 内置模块)

* 任务队列：bull\@4 + Redis (可选，用于处理大量同步任务)

* 文件操作：fs/promises (Node.js 内置模块)

## 3. 路由定义

| 路由             | 用途                       |
| -------------- | ------------------------ |
| /sync/settings | 同步设置页面，配置自动同步和冲突处理策略     |
| /sync/status   | 同步状态页面，显示实时同步状态和历史记录     |
| /files/\[id]   | 文件详情页面（增强），显示同步状态和手动同步选项 |

## 4. API 定义

### 4.1 同步设置相关 API

**获取用户同步设置**

```
GET /api/sync/settings
```

请求参数：无

响应：

| 参数名              | 参数类型      | 描述        |
| ---------------- | --------- | --------- |
| autoSyncEnabled  | boolean   | 是否启用自动同步  |
| syncFrequency    | number    | 同步频率（秒）   |
| conflictStrategy | string    | 冲突处理策略    |
| monitoredPaths   | string\[] | 监控的文件路径列表 |

示例：

```json
{
  "autoSyncEnabled": true,
  "syncFrequency": 300,
  "conflictStrategy": "prompt",
  "monitoredPaths": ["/Users/username/Documents", "/Users/username/Projects"]
}
```

**更新同步设置**

```
PUT /api/sync/settings
```

请求：

| 参数名              | 参数类型      | 是否必需  | 描述        |
| ---------------- | --------- | ----- | --------- |
| autoSyncEnabled  | boolean   | false | 是否启用自动同步  |
| syncFrequency    | number    | false | 同步频率（秒）   |
| conflictStrategy | string    | false | 冲突处理策略    |
| monitoredPaths   | string\[] | false | 监控的文件路径列表 |

响应：

| 参数名     | 参数类型    | 描述     |
| ------- | ------- | ------ |
| success | boolean | 操作是否成功 |
| message | string  | 操作结果消息 |

### 4.2 文件同步相关 API

**手动同步单个文件**

```
POST /api/sync/files/{fileId}
```

请求参数：

| 参数名   | 参数类型    | 是否必需  | 描述           |
| ----- | ------- | ----- | ------------ |
| force | boolean | false | 是否强制同步（忽略冲突） |

响应：

| 参数名          | 参数类型   | 描述                           |
| ------------ | ------ | ---------------------------- |
| status       | string | 同步状态：success/failed/conflict |
| message      | string | 同步结果消息                       |
| conflictInfo | object | 冲突信息（仅当 status 为 conflict 时） |

示例：

```json
{
  "status": "conflict",
  "message": "文件存在冲突，需要用户选择处理方式",
  "conflictInfo": {
    "systemFileSize": 1024,
    "sourceFileSize": 2048,
    "systemModifiedAt": "2025-01-10T12:00:00Z",
    "sourceModifiedAt": "2025-01-10T13:00:00Z",
    "systemFileHash": "abc123",
    "sourceFileHash": "def456"
  }
}
```

**批量同步文件**

```
POST /api/sync/files/batch
```

请求：

| 参数名     | 参数类型      | 是否必需  | 描述           |
| ------- | --------- | ----- | ------------ |
| fileIds | string\[] | true  | 要同步的文件 ID 列表 |
| force   | boolean   | false | 是否强制同步       |

响应：

| 参数名     | 参数类型      | 描述        |
| ------- | --------- | --------- |
| results | object\[] | 每个文件的同步结果 |
| summary | object    | 同步结果汇总    |

**获取同步状态**

```
GET /api/sync/status
```

响应：

| 参数名           | 参数类型    | 描述     |
| ------------- | ------- | ------ |
| totalFiles    | number  | 总文件数   |
| syncedFiles   | number  | 已同步文件数 |
| pendingFiles  | number  | 待同步文件数 |
| conflictFiles | number  | 冲突文件数  |
| lastSyncAt    | string  | 最后同步时间 |
| isRunning     | boolean | 是否正在同步 |

### 4.3 同步日志相关 API

**获取同步日志**

```
GET /api/sync/logs
```

请求参数：

| 参数名    | 参数类型   | 是否必需  | 描述          |
| ------ | ------ | ----- | ----------- |
| page   | number | false | 页码（默认 1）    |
| limit  | number | false | 每页数量（默认 20） |
| fileId | string | false | 筛选特定文件的日志   |
| status | string | false | 筛选特定状态的日志   |

响应：

| 参数名   | 参数类型      | 描述     |
| ----- | --------- | ------ |
| logs  | object\[] | 同步日志列表 |
| total | number    | 总记录数   |
| page  | number    | 当前页码   |
| limit | number    | 每页数量   |

## 5. 服务器架构图

```mermaid
graph TD
    A[客户端请求] --> B[Next.js API 路由层]
    B --> C[认证中间件]
    C --> D[同步控制器层]
    D --> E[文件同步服务层]
    E --> F[文件监控服务]
    E --> G[哈希计算服务]
    E --> H[冲突解决服务]
    E --> I[数据访问层 (Prisma)]
    I --> J[(SQLite 数据库)]
    F --> K[文件系统]
    G --> K
    H --> K

    subgraph 服务器
        B
        C
        D
        E
        F
        G
        H
        I
    end
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    USER ||--o{ FILE : owns
    USER ||--o{ SYNC_SETTING : has
    FILE ||--o{ SYNC_LOG : generates
    USER ||--o{ SYNC_LOG : creates
    FILE ||--o{ FILE_TAG : has
    TAG ||--o{ FILE_TAG : belongs_to
    CATEGORY ||--o{ FILE : contains
    USER ||--o{ CATEGORY : owns
    USER ||--o{ TAG : owns

    USER {
        string id PK
        string email
        string password
        string name
        datetime createdAt
        datetime updatedAt
    }
    
    FILE {
        string id PK
        string filename
        string originalName
        string path
        string sourcePath
        int size
        string mimeType
        string fileHash
        datetime uploadedAt
        datetime updatedAt
        datetime lastSyncAt
        datetime sourceModifiedAt
        string syncStatus
        string userId FK
        string categoryId FK
    }
    
    SYNC_SETTING {
        string id PK
        string userId FK
        boolean autoSyncEnabled
        int syncFrequency
        string conflictStrategy
        text monitoredPaths
        datetime createdAt
        datetime updatedAt
    }
    
    SYNC_LOG {
        string id PK
        string fileId FK
        string userId FK
        string syncType
        string status
        text message
        text errorDetails
        datetime createdAt
    }
    
    CATEGORY {
        string id PK
        string name
        string description
        string color
        string userId FK
        datetime createdAt
        datetime updatedAt
    }
    
    TAG {
        string id PK
        string name
        string color
        string userId FK
        datetime createdAt
        datetime updatedAt
    }
    
    FILE_TAG {
        string id PK
        string fileId FK
        string tagId FK
    }
```

### 6.2 数据定义语言 (DDL)

**扩展现有 File 表**

```sql
-- 为 files 表添加同步相关字段
ALTER TABLE files ADD COLUMN source_path TEXT; -- 源文件路径
ALTER TABLE files ADD COLUMN file_hash TEXT; -- 文件哈希值
ALTER TABLE files ADD COLUMN last_sync_at DATETIME; -- 最后同步时间
ALTER TABLE files ADD COLUMN sync_status TEXT DEFAULT 'synced'; -- 同步状态
ALTER TABLE files ADD COLUMN source_modified_at DATETIME; -- 源文件修改时间

-- 创建索引以提高查询性能
CREATE INDEX idx_files_sync_status ON files(sync_status);
CREATE INDEX idx_files_source_path ON files(source_path);
CREATE INDEX idx_files_file_hash ON files(file_hash);
CREATE INDEX idx_files_last_sync_at ON files(last_sync_at DESC);
```

**同步设置表**

```sql
-- 创建同步设置表
CREATE TABLE sync_settings (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    user_id TEXT NOT NULL,
    auto_sync_enabled BOOLEAN DEFAULT false,
    sync_frequency INTEGER DEFAULT 300, -- 同步频率（秒）
    conflict_strategy TEXT DEFAULT 'prompt' CHECK (conflict_strategy IN ('auto_overwrite', 'keep_original', 'prompt')),
    monitored_paths TEXT, -- JSON格式的监控路径列表
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 创建索引
CREATE UNIQUE INDEX idx_sync_settings_user_id ON sync_settings(user_id);

-- 初始化数据
INSERT INTO sync_settings (user_id, auto_sync_enabled, sync_frequency, conflict_strategy)
SELECT id, false, 300, 'prompt' FROM users;
```

**同步日志表**

```sql
-- 创建同步日志表
CREATE TABLE sync_logs (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    file_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    sync_type TEXT NOT NULL CHECK (sync_type IN ('auto', 'manual', 'batch')),
    status TEXT NOT NULL CHECK (status IN ('success', 'failed', 'conflict', 'skipped')),
    message TEXT,
    error_details TEXT, -- 详细错误信息（JSON格式）
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 创建索引
CREATE INDEX idx_sync_logs_file_id ON sync_logs(file_id);
CREATE INDEX idx_sync_logs_user_id ON sync_logs(user_id);
CREATE INDEX idx_sync_logs_status ON sync_logs(status);
CREATE INDEX idx_sync_logs_created_at ON sync_logs(created_at DESC);
CREATE INDEX idx_sync_logs_sync_type ON sync_logs(sync_type);
```

**文件监控任务表**

```sql
-- 创建文件监控任务表（用于管理监控任务）
CREATE TABLE file_watchers (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    user_id TEXT NOT NULL,
    watch_path TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    last_scan_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 创建索引
CREATE INDEX idx_file_watchers_user_id ON file_watchers(user_id);
CREATE INDEX idx_file_watchers_is_active ON file_watchers(is_active);
CREATE UNIQUE INDEX idx_file_watchers_user_path ON file_watchers(user_id, watch_path);
```

## 7. 核心服务实现

### 7.1 文件同步服务类

```typescript
// src/lib/services/FileSyncService.ts
import { FSWatcher, watch } from 'chokidar'
import { createHash } from 'crypto'
import { readFile, stat, access } from 'fs/promises'
import { prisma } from '@/lib/prisma'

export interface SyncResult {
  status: 'success' | 'failed' | 'conflict' | 'skipped'
  message: string
  conflictInfo?: {
    systemFileSize: number
    sourceFileSize: number
    systemModifiedAt: Date
    sourceModifiedAt: Date
    systemFileHash: string
    sourceFileHash: string
  }
}

export class FileSyncService {
  private static instance: FileSyncService
  private watchers: Map<string, FSWatcher> = new Map()
  private syncQueue: Map<string, Promise<SyncResult>> = new Map()

  static getInstance(): FileSyncService {
    if (!FileSyncService.instance) {
      FileSyncService.instance = new FileSyncService()
    }
    return FileSyncService.instance
  }

  // 计算文件哈希
  async calculateFileHash(filePath: string): Promise<string> {
    try {
      const buffer = await readFile(filePath)
      return createHash('sha256').update(buffer).digest('hex')
    } catch (error) {
      throw new Error(`无法计算文件哈希: ${error.message}`)
    }
  }

  // 检测文件变更
  async detectChanges(fileId: string): Promise<boolean> {
    const file = await prisma.file.findUnique({ where: { id: fileId } })
    if (!file || !file.sourcePath) return false

    try {
      // 检查源文件是否存在
      await access(file.sourcePath)
      
      // 获取源文件信息
      const sourceStats = await stat(file.sourcePath)
      const sourceHash = await this.calculateFileHash(file.sourcePath)
      
      // 比较哈希值和修改时间
      const hasChanged = 
        file.fileHash !== sourceHash ||
        file.sourceModifiedAt?.getTime() !== sourceStats.mtime.getTime()
      
      return hasChanged
    } catch (error) {
      console.error(`检测文件变更失败: ${error.message}`)
      return false
    }
  }

  // 同步单个文件
  async syncFile(fileId: string, force: boolean = false): Promise<SyncResult> {
    // 防止重复同步
    if (this.syncQueue.has(fileId)) {
      return await this.syncQueue.get(fileId)!
    }

    const syncPromise = this._performSync(fileId, force)
    this.syncQueue.set(fileId, syncPromise)
    
    try {
      const result = await syncPromise
      return result
    } finally {
      this.syncQueue.delete(fileId)
    }
  }

  private async _performSync(fileId: string, force: boolean): Promise<SyncResult> {
    const file = await prisma.file.findUnique({ where: { id: fileId } })
    if (!file) {
      return { status: 'failed', message: '文件不存在' }
    }

    if (!file.sourcePath) {
      return { status: 'skipped', message: '文件没有关联的源路径' }
    }

    try {
      // 检查源文件是否存在
      await access(file.sourcePath)
      
      // 获取源文件信息
      const sourceStats = await stat(file.sourcePath)
      const sourceHash = await this.calculateFileHash(file.sourcePath)
      
      // 检查是否有变更
      const hasChanged = await this.detectChanges(fileId)
      if (!hasChanged && !force) {
        return { status: 'skipped', message: '文件没有变更' }
      }

      // 检查冲突
      if (!force && file.updatedAt > file.lastSyncAt) {
        // 系统文件在上次同步后被修改过，可能存在冲突
        const systemHash = await this.calculateFileHash(
          join(process.cwd(), 'uploads', file.filename)
        )
        
        if (systemHash !== sourceHash) {
          return {
            status: 'conflict',
            message: '检测到文件冲突',
            conflictInfo: {
              systemFileSize: file.size,
              sourceFileSize: sourceStats.size,
              systemModifiedAt: file.updatedAt,
              sourceModifiedAt: sourceStats.mtime,
              systemFileHash: file.fileHash || '',
              sourceFileHash: sourceHash
            }
          }
        }
      }

      // 执行同步
      await this._copyFile(file.sourcePath, join(process.cwd(), 'uploads', file.filename))
      
      // 更新数据库记录
      await prisma.file.update({
        where: { id: fileId },
        data: {
          size: sourceStats.size,
          fileHash: sourceHash,
          sourceModifiedAt: sourceStats.mtime,
          lastSyncAt: new Date(),
          syncStatus: 'synced',
          updatedAt: new Date()
        }
      })

      // 记录同步日志
      await this._logSync(fileId, file.userId, 'manual', 'success', '文件同步成功')

      return { status: 'success', message: '文件同步成功' }
    } catch (error) {
      await this._logSync(fileId, file.userId, 'manual', 'failed', error.message)
      return { status: 'failed', message: `同步失败: ${error.message}` }
    }
  }

  // 启动文件监控
  async startWatching(userId: string): Promise<void> {
    const settings = await prisma.syncSetting.findUnique({ where: { userId } })
    if (!settings?.autoSyncEnabled || !settings.monitoredPaths) return

    const paths = JSON.parse(settings.monitoredPaths) as string[]
    
    const watcher = watch(paths, {
      ignored: /(^|[\/\\])\../, // 忽略隐藏文件
      persistent: true,
      ignoreInitial: true
    })

    watcher.on('change', async (filePath) => {
      await this._handleFileChange(userId, filePath)
    })

    watcher.on('add', async (filePath) => {
      await this._handleFileAdd(userId, filePath)
    })

    watcher.on('unlink', async (filePath) => {
      await this._handleFileDelete(userId, filePath)
    })

    this.watchers.set(userId, watcher)
  }

  // 停止文件监控
  async stopWatching(userId: string): Promise<void> {
    const watcher = this.watchers.get(userId)
    if (watcher) {
      await watcher.close()
      this.watchers.delete(userId)
    }
  }

  private async _handleFileChange(userId: string, filePath: string): Promise<void> {
    // 查找对应的文件记录
    const file = await prisma.file.findFirst({
      where: { userId, sourcePath: filePath }
    })

    if (file) {
      // 自动同步文件
      await this.syncFile(file.id)
    }
  }

  private async _handleFileAdd(userId: string, filePath: string): Promise<void> {
    // 处理新文件添加逻辑
    console.log(`新文件添加: ${filePath}`)
  }

  private async _handleFileDelete(userId: string, filePath: string): Promise<void> {
    // 处理文件删除逻辑
    const file = await prisma.file.findFirst({
      where: { userId, sourcePath: filePath }
    })

    if (file) {
      await prisma.file.update({
        where: { id: file.id },
        data: { syncStatus: 'source_deleted' }
      })
    }
  }

  private async _copyFile(source: string, destination: string): Promise<void> {
    const { copyFile } = await import('fs/promises')
    await copyFile(source, destination)
  }

  private async _logSync(
    fileId: string,
    userId: string,
    syncType: string,
    status: string,
    message: string,
    errorDetails?: any
  ): Promise<void> {
    await prisma.syncLog.create({
      data: {
        fileId,
        userId,
        syncType,
        status,
        message,
        errorDetails: errorDetails ? JSON.stringify(errorDetails) : null
      }
    })
  }
}
```

### 7.2 Prisma Schema 更新

```prisma
// prisma/schema.prisma 的扩展部分
model File {
  id               String    @id @default(cuid())
  filename         String
  originalName     String
  path             String
  sourcePath       String?   // 源文件路径
  size             Int
  mimeType         String
  fileHash         String?   // 文件哈希值
  uploadedAt       DateTime  @default(now())
  updatedAt        DateTime  @updatedAt
  lastSyncAt       DateTime? // 最后同步时间
  sourceModifiedAt DateTime? // 源文件修改时间
  syncStatus       String    @default("synced") // 同步状态

  userId     String
  user       User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  categoryId String?
  category   Category? @relation(fields: [categoryId], references: [id])
  tags       FileTag[]
  syncLogs   SyncLog[]

  @@map("files")
}

model SyncSetting {
  id               String   @id @default(cuid())
  userId           String   @unique
  autoSyncEnabled  Boolean  @default(false)
  syncFrequency    Int      @default(300) // 秒
  conflictStrategy String   @default("prompt")
  monitoredPaths   String?  // JSON 格式
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("sync_settings")
}

model SyncLog {
  id           String   @id @default(cuid())
  fileId       String
  userId       String
  syncType     String   // auto, manual, batch
  status       String   // success, failed, conflict, skipped
  message      String
  errorDetails String?  // JSON 格式
  createdAt    DateTime @default(now())

  file File @relation(fields: [fileId], references: [id], onDelete: Cascade)
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("sync_logs")
}

// 扩展 User 模型
model User {
  id        String   @id @default(cuid())
  email     String   @unique
  password  String
  name      String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  files       File[]
  categories  Category[]
  tags        Tag[]
  syncSetting SyncSetting?
  syncLogs    SyncLog[]

  @@map("users")
}
```

## 8. 部署和运维

### 8.1 环境变量配置

```env
# .env.local
DATABASE_URL="file:./dev.db"
NEXTAUTH_SECRET="your-secret-key"
NEXTAUTH_URL="http://localhost:3000"

# 文件同步配置
SYNC_ENABLED=true
SYNC_MAX_FILE_SIZE=52428800  # 50MB
SYNC_BATCH_SIZE=10
SYNC_TIMEOUT=30000  # 30秒
```

### 8.2 性能优化

* **批量处理**：使用队列系统处理大量同步任务

* **增量同步**：只同步变更的文件

* **缓存机制**：缓存文件哈希值和状态信息

* **并发控制**：限制同时进行的同步任务数量

### 8.3 监控和日志

* **同步状态监控**：实时监控同步任务的执行状态

* **性能指标**：跟踪同步速度、成功率、错误率

* **错误报警**：当同步失败率超过阈值时发送报警

* **日志轮转**：定期清理过期的同步日志

