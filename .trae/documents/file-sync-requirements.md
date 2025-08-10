# 文件同步功能需求文档

## 1. 产品概述

文件同步功能旨在解决当原始文件（磁盘上的源文件）发生更改时，系统能够自动检测变化并同步更新数据库中的文件信息和存储的文件副本。该功能确保系统中的文件始终与原始文件保持一致，提供实时的文件状态管理。

* 主要目的：解决文件版本不一致问题，确保系统中的文件信息与实际文件状态同步

* 目标用户：需要频繁更新文件内容的用户，如文档编辑者、设计师、开发者

* 产品价值：提高文件管理的准确性和实时性，减少手动同步的工作量

## 2. 核心功能

### 2.1 用户角色

| 角色   | 注册方式 | 核心权限                    |
| ---- | ---- | ----------------------- |
| 普通用户 | 邮箱注册 | 可以上传文件、启用自动同步、查看同步状态    |
| 高级用户 | 付费升级 | 可以批量同步、自定义同步策略、查看详细同步日志 |

### 2.2 功能模块

文件同步功能包含以下主要页面：

1. **同步设置页面**：同步策略配置、文件监控设置、同步频率调整
2. **同步状态页面**：实时同步状态显示、同步历史记录、冲突处理
3. **文件详情页面增强**：文件同步状态指示器、手动同步按钮、版本对比

### 2.3 页面详情

| 页面名称   | 模块名称    | 功能描述                              |
| ------ | ------- | --------------------------------- |
| 同步设置页面 | 自动同步配置  | 启用/禁用自动同步、设置同步频率（实时/定时）、选择监控的文件类型 |
| 同步设置页面 | 冲突处理策略  | 配置文件冲突时的处理方式（覆盖/保留/提示用户选择）        |
| 同步设置页面 | 源文件路径管理 | 添加/删除需要监控的文件夹路径、设置文件过滤规则          |
| 同步状态页面 | 实时状态监控  | 显示当前同步状态、正在同步的文件列表、同步进度条          |
| 同步状态页面 | 同步历史记录  | 查看历史同步记录、同步成功/失败统计、错误日志查看         |
| 同步状态页面 | 冲突解决中心  | 显示需要用户处理的文件冲突、提供冲突解决选项            |
| 文件详情页面 | 同步状态指示器 | 显示文件当前同步状态（已同步/待同步/冲突/错误）         |
| 文件详情页面 | 手动同步控制  | 手动触发单个文件同步、强制重新同步、查看同步日志          |
| 文件详情页面 | 版本对比工具  | 对比系统文件与源文件的差异、显示文件修改时间和大小变化       |

## 3. 核心流程

### 3.1 自动同步流程

用户启用自动同步后，系统会定期扫描监控的文件夹，检测文件变化并自动同步到系统中。

### 3.2 手动同步流程

用户可以在文件详情页面或同步状态页面手动触发同步，系统会立即检查并同步指定文件。

### 3.3 冲突处理流程

当检测到文件冲突时，系统根据用户设置的策略自动处理或提示用户手动选择处理方式。

```mermaid
graph TD
    A[文件变更检测] --> B{文件是否存在冲突?}
    B -->|否| C[自动同步文件]
    B -->|是| D{冲突处理策略}
    D -->|自动覆盖| C
    D -->|保留原文件| E[跳过同步]
    D -->|用户选择| F[显示冲突解决界面]
    F --> G[用户选择处理方式]
    G --> C
    G --> E
    C --> H[更新数据库记录]
    H --> I[发送同步完成通知]
```

## 4. 用户界面设计

### 4.1 设计风格

* 主色调：蓝色 (#3B82F6) 和绿色 (#10B981)

* 次要色调：灰色 (#6B7280) 和红色 (#EF4444，用于错误状态)

* 按钮样式：圆角按钮，支持不同状态（正常/悬停/禁用）

* 字体：系统默认字体，标题使用 16-20px，正文使用 14px

* 布局风格：卡片式布局，顶部导航栏

* 图标风格：使用 Lucide React 图标库，简洁线性风格

### 4.2 页面设计概览

| 页面名称   | 模块名称    | UI 元素                         |
| ------ | ------- | ----------------------------- |
| 同步设置页面 | 自动同步配置  | 开关按钮（蓝色）、下拉选择框、滑块控件、说明文字（灰色）  |
| 同步设置页面 | 冲突处理策略  | 单选按钮组、图标说明、预览示例               |
| 同步状态页面 | 实时状态监控  | 状态指示灯（绿色/黄色/红色）、进度条、实时更新的文件列表 |
| 同步状态页面 | 同步历史记录  | 时间轴样式、成功/失败图标、可展开的详情卡片        |
| 文件详情页面 | 同步状态指示器 | 彩色状态徽章、同步时间戳、状态图标             |
| 文件详情页面 | 手动同步控制  | 同步按钮（蓝色）、刷新图标、加载动画            |

### 4.3 响应式设计

采用桌面优先的响应式设计，支持移动端适配。在移动设备上，同步状态页面会调整为垂直布局，文件列表采用卡片式展示。支持触摸操作优化，按钮和可点击区域增大到适合手指操作的尺寸。

## 5. 技术实现要点

### 5.1 文件变更检测机制

* **文件哈希检测**：使用 MD5 或 SHA-256 计算文件哈希值，对比检测内容变化

* **修改时间检测**：监控文件的 `mtime`（修改时间）和 `ctime`（状态改变时间）

* **文件大小检测**：对比文件大小变化作为快速预检

* **文件系统监控**：使用 Node.js 的 `fs.watch` 或 `chokidar` 库实现实时文件监控

### 5.2 同步策略

* **实时同步**：文件变更后立即触发同步（适合重要文件）

* **定时同步**：按设定间隔（5分钟/15分钟/1小时）批量同步

* **手动同步**：用户主动触发的同步操作

* **智能同步**：根据文件类型和使用频率自动调整同步策略

### 5.3 冲突处理机制

* **自动覆盖**：系统文件始终被源文件覆盖

* **保留原文件**：保持系统文件不变，忽略源文件变更

* **版本保存**：保存冲突文件的多个版本供用户选择

* **用户决策**：弹出对话框让用户选择处理方式

### 5.4 数据库扩展

需要在现有数据库模型基础上添加以下字段和表：

```sql
-- 扩展 File 表
ALTER TABLE files ADD COLUMN source_path TEXT; -- 源文件路径
ALTER TABLE files ADD COLUMN file_hash TEXT; -- 文件哈希值
ALTER TABLE files ADD COLUMN last_sync_at DATETIME; -- 最后同步时间
ALTER TABLE files ADD COLUMN sync_status TEXT DEFAULT 'synced'; -- 同步状态
ALTER TABLE files ADD COLUMN source_modified_at DATETIME; -- 源文件修改时间

-- 新增同步配置表
CREATE TABLE sync_settings (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    auto_sync_enabled BOOLEAN DEFAULT false,
    sync_frequency INTEGER DEFAULT 300, -- 同步频率（秒）
    conflict_strategy TEXT DEFAULT 'prompt', -- 冲突处理策略
    monitored_paths TEXT, -- JSON格式的监控路径列表
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 新增同步日志表
CREATE TABLE sync_logs (
    id TEXT PRIMARY KEY,
    file_id TEXT NOT NULL,
    sync_type TEXT NOT NULL, -- 'auto', 'manual', 'conflict'
    status TEXT NOT NULL, -- 'success', 'failed', 'conflict'
    message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (file_id) REFERENCES files(id)
);
```

### 5.5 API 设计

#### 5.5.1 同步配置 API

```typescript
// 获取同步设置
GET /api/sync/settings
Response: {
  autoSyncEnabled: boolean
  syncFrequency: number
  conflictStrategy: 'auto_overwrite' | 'keep_original' | 'prompt'
  monitoredPaths: string[]
}

// 更新同步设置
PUT /api/sync/settings
Request: {
  autoSyncEnabled?: boolean
  syncFrequency?: number
  conflictStrategy?: string
  monitoredPaths?: string[]
}
```

#### 5.5.2 文件同步 API

```typescript
// 手动同步单个文件
POST /api/sync/files/{fileId}
Response: {
  status: 'success' | 'failed' | 'conflict'
  message: string
  conflictInfo?: {
    systemFileSize: number
    sourceFileSize: number
    systemModifiedAt: string
    sourceModifiedAt: string
  }
}

// 批量同步文件
POST /api/sync/files/batch
Request: {
  fileIds: string[]
}

// 获取同步状态
GET /api/sync/status
Response: {
  totalFiles: number
  syncedFiles: number
  pendingFiles: number
  conflictFiles: number
  lastSyncAt: string
}
```

#### 5.5.3 同步日志 API

```typescript
// 获取同步日志
GET /api/sync/logs?page=1&limit=20&fileId={fileId}
Response: {
  logs: {
    id: string
    fileId: string
    fileName: string
    syncType: string
    status: string
    message: string
    createdAt: string
  }[]
  total: number
  page: number
  limit: number
}
```

### 5.6 后台同步服务

实现一个后台服务来处理文件监控和自动同步：

```typescript
// 文件监控服务
class FileSyncService {
  private watchers: Map<string, FSWatcher> = new Map()
  
  // 启动文件监控
  startWatching(userId: string, paths: string[]): void
  
  // 停止文件监控
  stopWatching(userId: string): void
  
  // 检测文件变更
  detectChanges(filePath: string): Promise<boolean>
  
  // 同步文件
  syncFile(fileId: string): Promise<SyncResult>
  
  // 处理冲突
  handleConflict(fileId: string, strategy: ConflictStrategy): Promise<void>
}
```

## 6. 实施计划

### 阶段一：基础架构（1-2周）

* 数据库模型扩展

* 基础 API 开发

* 文件哈希和变更检测功能

### 阶段二：核心功能（2-3周）

* 手动同步功能

* 同步设置页面

* 文件状态显示

### 阶段三：自动化功能（2-3周）

* 自动同步服务

* 文件监控功能

* 冲突处理机制

### 阶段四：用户体验优化（1-2周）

* 同步状态页面

* 版本对比功能

* 性能优化和测试

## 7. 风险和挑战

### 7.1 技术风险

* **性能问题**：大量文件监控可能影响系统性能

* **文件锁定**：正在使用的文件可能无法同步

* **跨平台兼容性**：不同操作系统的文件系统差异

### 7.2 解决方案

* 实现智能监控，只监控活跃使用的文件

* 添加文件锁定检测和重试机制

* 使用跨平台的文件操作库

### 7.3 用户体验风险

* **同步冲突频繁**：可能影响用户工作流程

* **同步延迟**：实时性要求高的场景

### 7.4 缓解措施

* 提供灵活的冲突处理策略

* 优化同步算法，减少不必要的同步操作

* 提供清晰的状态反馈和用户指导

