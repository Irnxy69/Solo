# 文件类型分类技术架构文档

## 1. 架构设计

```mermaid
graph TD
    A[用户浏览器] --> B[React前端应用]
    B --> C[Next.js API路由]
    C --> D[Prisma ORM]
    D --> E[SQLite数据库]
    C --> F[文件系统]
    
    subgraph "前端层"
        B
    end
    
    subgraph "API层"
        C
    end
    
    subgraph "数据层"
        D
        E
    end
    
    subgraph "存储层"
        F
    end
```

## 2. 技术描述

* 前端：React\@18 + Next.js\@14 + TypeScript + Tailwind CSS

* 后端：Next.js API Routes + Prisma ORM

* 数据库：SQLite（通过Prisma）

* 文件处理：Node.js文件系统API

## 3. 路由定义

| 路由                     | 用途                   |
| ---------------------- | -------------------- |
| /categories            | 分类管理页面，显示手动分类和文件类型分类 |
| /files?type={fileType} | 按文件类型筛选的文件列表页面       |
| /export/{taskId}       | 导出进度页面               |

## 4. API定义

### 4.1 核心API

#### 获取文件类型统计

```
GET /api/files/stats
```

响应：

| 参数名称      | 参数类型   | 描述      |
| --------- | ------ | ------- |
| total     | number | 总文件数    |
| images    | number | 图片文件数   |
| documents | number | 文档文件数   |
| videos    | number | 视频文件数   |
| audio     | number | 音频文件数   |
| others    | number | 其他类型文件数 |

示例响应：

```json
{
  "total": 15,
  "images": 5,
  "documents": 8,
  "videos": 1,
  "audio": 0,
  "others": 1
}
```

#### 按文件类型导出

```
POST /api/files/export-by-type
```

请求：

| 参数名称     | 参数类型   | 是否必需  | 描述                                        |
| -------- | ------ | ----- | ----------------------------------------- |
| fileType | string | true  | 文件类型：images/documents/videos/audio/others |
| options  | object | false | 导出选项配置                                    |

响应：

| 参数名称    | 参数类型   | 描述     |
| ------- | ------ | ------ |
| taskId  | string | 导出任务ID |
| message | string | 操作结果消息 |

示例请求：

```json
{
  "fileType": "images",
  "options": {
    "fileNameFormat": "original"
  }
}
```

#### 获取按类型筛选的文件列表

```
GET /api/files?type={fileType}
```

请求参数：

| 参数名称  | 参数类型   | 是否必需  | 描述        |
| ----- | ------ | ----- | --------- |
| type  | string | true  | 文件类型筛选条件  |
| page  | number | false | 页码，默认1    |
| limit | number | false | 每页数量，默认20 |

## 5. 数据模型

### 5.1 数据模型定义

现有的数据模型已经支持文件类型分类功能，主要使用File表中的mimeType字段进行分类：

```mermaid
erDiagram
    USER ||--o{ FILE : owns
    USER ||--o{ CATEGORY : creates
    USER ||--o{ EXPORT_TASK : initiates
    CATEGORY ||--o{ FILE : contains
    CATEGORY ||--o{ EXPORT_TASK : exports
    
    USER {
        string id PK
        string email
        string name
        datetime createdAt
    }
    
    FILE {
        string id PK
        string filename
        string originalName
        string mimeType
        int size
        datetime uploadedAt
        string userId FK
        string categoryId FK
    }
    
    CATEGORY {
        string id PK
        string name
        string description
        string userId FK
        datetime createdAt
    }
    
    EXPORT_TASK {
        string id PK
        string userId FK
        string categoryId FK
        string status
        int progress
        datetime createdAt
    }
```

### 5.2 文件类型分类逻辑

文件类型分类基于mimeType字段进行判断：

```sql
-- 图片文件
SELECT * FROM files WHERE mimeType LIKE 'image/%';

-- 文档文件
SELECT * FROM files WHERE 
  mimeType LIKE '%pdf%' OR 
  mimeType LIKE '%document%' OR 
  mimeType LIKE '%text%' OR 
  mimeType LIKE '%word%' OR 
  mimeType LIKE '%excel%' OR 
  mimeType LIKE '%powerpoint%' OR 
  mimeType = 'application/pdf' OR 
  mimeType = 'text/plain';

-- 视频文件
SELECT * FROM files WHERE mimeType LIKE 'video/%';

-- 音频文件
SELECT * FROM files WHERE mimeType LIKE 'audio/%';

-- 其他文件（排除以上所有类型）
```

## 6. 实现细节

### 6.1 前端实现要点

1. **分类管理页面改造**：

   * 在现有分类列表上方添加文件类型统计区域

   * 使用相同的卡片组件渲染文件类型分类

   * 为文件类型分类添加特殊标识和样式

2. **状态管理**：

   * 使用React useState管理文件类型统计数据

   * 实现统计数据的实时更新

   * 处理导出状态的UI反馈

3. **路由处理**：

   * 支持通过URL参数传递文件类型筛选条件

   * 实现文件类型分类到文件列表的导航

### 6.2 后端实现要点

1. **API扩展**：

   * 扩展现有的/api/files/stats API（已存在）

   * 新增/api/files/export-by-type API

   * 修改/api/files API支持type参数筛选

2. **导出功能**：

   * 复用现有的ExportTask模型

   * 为文件类型导出创建虚拟分类ID

   * 实现按MIME类型筛选文件的导出逻辑

3. **性能优化**：

   * 使用数据库索引优化MIME类型查询

   * 实现统计数据的缓存机制

   * 优化大量文件的导出性能

