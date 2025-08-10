# 分类导出功能技术架构文档

## 1. 架构设计

```mermaid
graph TD
    A[用户浏览器] --> B[React前端应用]
    B --> C[导出API]
    C --> D[文件打包服务]
    D --> E[文件系统]
    D --> F[Prisma数据库]
    C --> G[下载服务]
    G --> H[临时存储]

    subgraph "前端层"
        B
    end

    subgraph "API层"
        C
        G
    end

    subgraph "服务层"
        D
    end

    subgraph "数据层"
        E
        F
        H
    end
```

## 2. 技术描述

* **前端**：React\@18 + TypeScript + Tailwind CSS + Lucide Icons

* **后端**：Next.js API Routes + Node.js

* **数据库**：Prisma + SQLite

* **文件处理**：Node.js fs模块 + archiver库（ZIP压缩）

* **下载管理**：临时文件存储 + 定时清理

## 3. 路由定义

| 路由                  | 用途            |
| ------------------- | ------------- |
| /categories         | 分类管理页面，包含导出按钮 |
| /categories/\[id]   | 分类详情页面，显示导出选项 |
| /export/\[taskId]   | 导出进度页面，显示打包状态 |
| /download/\[fileId] | 下载页面，提供文件下载   |

## 4. API定义

### 4.1 核心API

#### 创建导出任务

```
POST /api/categories/[id]/export
```

请求参数：

| 参数名称                      | 参数类型    | 是否必需  | 描述           |
| ------------------------- | ------- | ----- | ------------ |
| categoryId                | string  | true  | 分类ID         |
| options                   | object  | false | 导出选项配置       |
| options.includeSubfolders | boolean | false | 是否包含子文件夹（预留） |
| options.fileNameFormat    | string  | false | 文件命名格式       |

响应参数：

| 参数名称          | 参数类型   | 描述        |
| ------------- | ------ | --------- |
| taskId        | string | 导出任务ID    |
| status        | string | 任务状态      |
| estimatedTime | number | 预估完成时间（秒） |

示例：

```json
{
  "categoryId": "cat_123",
  "options": {
    "includeSubfolders": false,
    "fileNameFormat": "original"
  }
}
```

#### 查询导出进度

```
GET /api/export/[taskId]/status
```

响应参数：

| 参数名称           | 参数类型   | 描述                                          |
| -------------- | ------ | ------------------------------------------- |
| taskId         | string | 任务ID                                        |
| status         | string | 任务状态：pending, processing, completed, failed |
| progress       | number | 进度百分比 (0-100)                               |
| currentFile    | string | 当前处理的文件名                                    |
| totalFiles     | number | 总文件数                                        |
| processedFiles | number | 已处理文件数                                      |
| downloadUrl    | string | 下载链接（完成时）                                   |
| error          | string | 错误信息（失败时）                                   |

#### 下载导出文件

```
GET /api/export/[taskId]/download
```

响应：

* 成功：返回ZIP文件流

* 失败：返回错误信息JSON

### 4.2 数据模型扩展

#### ExportTask 表

```sql
CREATE TABLE export_tasks (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    categoryId TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    progress INTEGER DEFAULT 0,
    totalFiles INTEGER DEFAULT 0,
    processedFiles INTEGER DEFAULT 0,
    currentFile TEXT,
    filePath TEXT,
    fileSize INTEGER,
    options TEXT, -- JSON格式的导出选项
    error TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    completedAt DATETIME,
    expiresAt DATETIME,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (categoryId) REFERENCES categories(id) ON DELETE CASCADE
);

CREATE INDEX idx_export_tasks_user_id ON export_tasks(userId);
CREATE INDEX idx_export_tasks_status ON export_tasks(status);
CREATE INDEX idx_export_tasks_expires ON export_tasks(expiresAt);
```

## 5. 服务架构图

```mermaid
graph TD
    A[客户端请求] --> B[API控制器]
    B --> C[权限验证]
    C --> D[导出服务]
    D --> E[文件查询服务]
    E --> F[数据库]
    D --> G[文件打包服务]
    G --> H[文件系统]
    G --> I[ZIP压缩]
    I --> J[临时存储]
    D --> K[进度跟踪服务]
    K --> L[任务状态更新]
    L --> F

    subgraph "服务层"
        D
        E
        G
        K
    end

    subgraph "存储层"
        F
        H
        J
    end
```

## 6. 核心服务实现

### 6.1 CategoryExportService 类

```typescript
class CategoryExportService {
  // 创建导出任务
  async createExportTask(userId: string, categoryId: string, options?: ExportOptions): Promise<ExportTask>
  
  // 执行导出
  async executeExport(taskId: string): Promise<void>
  
  // 获取任务状态
  async getTaskStatus(taskId: string): Promise<ExportTaskStatus>
  
  // 清理过期任务
  async cleanupExpiredTasks(): Promise<void>
  
  // 打包文件
  private async packFiles(task: ExportTask): Promise<string>
  
  // 更新进度
  private async updateProgress(taskId: string, progress: number, currentFile?: string): Promise<void>
}
```

### 6.2 文件打包逻辑

```typescript
// 核心打包方法
async packFiles(categoryId: string, outputPath: string, onProgress?: (progress: number) => void): Promise<void> {
  const files = await prisma.file.findMany({
    where: { categoryId },
    include: { category: true }
  })
  
  const archive = archiver('zip', { zlib: { level: 9 } })
  const output = fs.createWriteStream(outputPath)
  
  archive.pipe(output)
  
  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    const filePath = path.join(process.cwd(), file.path)
    
    if (fs.existsSync(filePath)) {
      archive.file(filePath, { name: file.originalName })
    }
    
    // 更新进度
    const progress = Math.round(((i + 1) / files.length) * 100)
    onProgress?.(progress)
  }
  
  await archive.finalize()
}
```

## 7. 前端组件设计

### 7.1 ExportButton 组件

```typescript
interface ExportButtonProps {
  categoryId: string
  categoryName: string
  fileCount: number
  onExportStart?: () => void
  onExportComplete?: (downloadUrl: string) => void
}

const ExportButton: React.FC<ExportButtonProps> = ({ categoryId, categoryName, fileCount }) => {
  // 处理导出逻辑
  // 显示确认对话框
  // 启动导出任务
  // 跳转到进度页面
}
```

### 7.2 ExportProgress 组件

```typescript
interface ExportProgressProps {
  taskId: string
  onComplete?: (downloadUrl: string) => void
  onError?: (error: string) => void
}

const ExportProgress: React.FC<ExportProgressProps> = ({ taskId }) => {
  // 轮询任务状态
  // 显示进度条
  // 处理完成和错误状态
}
```

## 8. 错误处理和安全

### 8.1 错误处理策略

* **权限错误**：验证用户是否有权限访问指定分类

* **文件不存在**：跳过不存在的文件，记录警告日志

* **存储空间不足**：返回明确的错误信息

* **打包失败**：清理临时文件，更新任务状态

### 8.2 安全措施

* **用户权限验证**：确保只能导出自己的分类

* **文件路径验证**：防止路径遍历攻击

* **文件大小限制**：防止服务器资源耗尽

* **临时文件清理**：定期清理过期的导出文件

## 9. 性能优化

### 9.1 异步处理

* 导出任务在后台异步执行

* 使用队列机制处理并发导出请求

* 实现任务优先级管理

### 9.2 资源管理

* 限制同时进行的导出任务数量

* 监控服务器磁盘空间使用

* 实现智能的文件清理策略

### 9.3 缓存策略

* 对相同分类的重复导出请求进行缓存

* 实现增量导出（仅导出变更的文件）

* 使用文件哈希值检测文件变更

## 10. 部署和运维

### 10.1 环境配置

```env
# 导出功能配置
EXPORT_MAX_FILE_SIZE=500MB
EXPORT_MAX_FILES=1000
EXPORT_TIMEOUT=300000
EXPORT_CLEANUP_INTERVAL=3600000
EXPORT_TEMP_DIR=./temp/exports
```

### 10.2 监控指标

* 导出任务成功率

* 平均导出时间

* 服务器存储使用率

* 并发导出任务数量

### 10.3 日志记录

* 导出任务创建和完成日志

* 错误和异常日志

* 性能指标日志

