# API 文档

Solo 文件管理系统提供了完整的 RESTful API，支持文件管理、分类管理、标签管理等功能。

## 🔐 认证

所有 API 请求都需要用户认证。系统使用 NextAuth.js 进行身份验证。

### 认证方式

- **Session Cookie**: 通过浏览器会话 Cookie 自动认证
- **JWT Token**: 支持 JWT 令牌认证（开发中）

### 错误响应

未认证请求将返回：
```json
{
  "error": "未授权访问",
  "status": 401
}
```

## 📁 文件管理 API

### 获取文件列表

```http
GET /api/files
```

#### 查询参数

| 参数 | 类型 | 必需 | 描述 |
|------|------|------|------|
| `page` | number | 否 | 页码，默认为 1 |
| `limit` | number | 否 | 每页数量，默认为 20 |
| `search` | string | 否 | 搜索关键词 |
| `categoryId` | string | 否 | 分类 ID 筛选 |
| `type` | string | 否 | 文件类型筛选 (images, documents, videos, audio, others) |
| `tags` | string | 否 | 标签 ID 列表，逗号分隔 |

#### 响应示例

```json
{
  "files": [
    {
      "id": "file-id-1",
      "originalName": "document.pdf",
      "fileName": "uuid-filename.pdf",
      "path": "uploads/uuid-filename.pdf",
      "size": 1024000,
      "mimeType": "application/pdf",
      "uploadedAt": "2024-01-01T00:00:00.000Z",
      "category": {
        "id": "category-id",
        "name": "工作文档"
      },
      "tags": [
        {
          "id": "tag-id-1",
          "name": "重要"
        }
      ]
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

### 上传文件

```http
POST /api/files
```

#### 请求体 (multipart/form-data)

| 字段 | 类型 | 必需 | 描述 |
|------|------|------|------|
| `files` | File[] | 是 | 要上传的文件 |
| `categoryId` | string | 否 | 分类 ID |
| `tags` | string | 否 | 标签 ID 列表，JSON 字符串 |

#### 响应示例

```json
{
  "success": true,
  "files": [
    {
      "id": "file-id-1",
      "originalName": "document.pdf",
      "fileName": "uuid-filename.pdf",
      "size": 1024000,
      "mimeType": "application/pdf"
    }
  ]
}
```

### 更新文件信息

```http
PUT /api/files/[id]
```

#### 请求体

```json
{
  "categoryId": "new-category-id",
  "tags": ["tag-id-1", "tag-id-2"]
}
```

#### 响应示例

```json
{
  "success": true,
  "file": {
    "id": "file-id-1",
    "originalName": "document.pdf",
    "categoryId": "new-category-id",
    "tags": [
      {
        "id": "tag-id-1",
        "name": "重要"
      }
    ]
  }
}
```

### 删除文件

```http
DELETE /api/files/[id]
```

#### 响应示例

```json
{
  "success": true,
  "message": "文件删除成功"
}
```

### 获取文件统计

```http
GET /api/files/stats
```

#### 响应示例

```json
{
  "total": 150,
  "images": 45,
  "documents": 80,
  "videos": 15,
  "audio": 5,
  "others": 5
}
```

### 按类型导出文件

```http
POST /api/files/export-by-type
```

#### 请求体

```json
{
  "fileType": "images",
  "options": {
    "fileNameFormat": "original"
  }
}
```

#### 响应示例

```json
{
  "taskId": "export-task-id",
  "message": "图片文件导出任务已创建"
}
```

## 📂 分类管理 API

### 获取分类列表

```http
GET /api/categories
```

#### 响应示例

```json
{
  "categories": [
    {
      "id": "category-id-1",
      "name": "工作文档",
      "description": "工作相关的文档",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "_count": {
        "files": 25
      }
    }
  ]
}
```

### 创建分类

```http
POST /api/categories
```

#### 请求体

```json
{
  "name": "新分类",
  "description": "分类描述"
}
```

#### 响应示例

```json
{
  "success": true,
  "category": {
    "id": "new-category-id",
    "name": "新分类",
    "description": "分类描述"
  }
}
```

### 更新分类

```http
PUT /api/categories
```

#### 请求体

```json
{
  "id": "category-id",
  "name": "更新的分类名",
  "description": "更新的描述"
}
```

### 删除分类

```http
DELETE /api/categories
```

#### 请求体

```json
{
  "id": "category-id"
}
```

### 导出分类文件

```http
POST /api/categories/[id]/export
```

#### 请求体

```json
{
  "options": {
    "fileNameFormat": "original"
  }
}
```

## 🏷️ 标签管理 API

### 获取标签列表

```http
GET /api/tags
```

#### 响应示例

```json
{
  "tags": [
    {
      "id": "tag-id-1",
      "name": "重要",
      "color": "#ff0000",
      "_count": {
        "files": 10
      }
    }
  ]
}
```

### 创建标签

```http
POST /api/tags
```

#### 请求体

```json
{
  "name": "新标签",
  "color": "#00ff00"
}
```

### 更新标签

```http
PUT /api/tags
```

#### 请求体

```json
{
  "id": "tag-id",
  "name": "更新的标签",
  "color": "#0000ff"
}
```

### 删除标签

```http
DELETE /api/tags
```

#### 请求体

```json
{
  "id": "tag-id"
}
```

## 📤 导出管理 API

### 获取导出任务状态

```http
GET /api/export/[taskId]
```

#### 响应示例

```json
{
  "task": {
    "id": "task-id",
    "status": "processing",
    "progress": 75,
    "totalFiles": 100,
    "processedFiles": 75,
    "currentFile": "document.pdf",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "completedAt": null,
    "fileSize": null,
    "error": null
  }
}
```

#### 任务状态

- `pending`: 等待处理
- `processing`: 处理中
- `completed`: 已完成
- `failed`: 失败

### 下载导出文件

```http
GET /api/export/[taskId]/download
```

#### 响应

- 成功：返回 ZIP 文件流
- 失败：返回错误信息

## 🔍 搜索 API

### 全局搜索

```http
GET /api/search
```

#### 查询参数

| 参数 | 类型 | 必需 | 描述 |
|------|------|------|------|
| `q` | string | 是 | 搜索关键词 |
| `type` | string | 否 | 搜索类型 (files, categories, tags, all) |
| `limit` | number | 否 | 结果数量限制 |

#### 响应示例

```json
{
  "results": {
    "files": [
      {
        "id": "file-id",
        "originalName": "document.pdf",
        "type": "file"
      }
    ],
    "categories": [
      {
        "id": "category-id",
        "name": "工作文档",
        "type": "category"
      }
    ],
    "tags": [
      {
        "id": "tag-id",
        "name": "重要",
        "type": "tag"
      }
    ]
  },
  "total": 15
}
```

## 👤 用户管理 API

### 获取用户信息

```http
GET /api/user/profile
```

#### 响应示例

```json
{
  "user": {
    "id": "user-id",
    "name": "用户名",
    "email": "user@example.com",
    "image": "https://avatar.url",
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### 更新用户信息

```http
PUT /api/user/profile
```

#### 请求体

```json
{
  "name": "新用户名"
}
```

### 获取用户统计

```http
GET /api/user/stats
```

#### 响应示例

```json
{
  "stats": {
    "totalFiles": 150,
    "totalSize": 1073741824,
    "categoriesCount": 10,
    "tagsCount": 25,
    "uploadsThisMonth": 15
  }
}
```

## 🔧 系统 API

### 健康检查

```http
GET /api/health
```

#### 响应示例

```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "version": "1.0.0"
}
```

### 系统信息

```http
GET /api/system/info
```

#### 响应示例

```json
{
  "version": "1.0.0",
  "nodeVersion": "18.17.0",
  "platform": "linux",
  "uptime": 3600,
  "memory": {
    "used": 134217728,
    "total": 1073741824
  }
}
```

## 📊 错误代码

### HTTP 状态码

| 状态码 | 描述 |
|--------|------|
| 200 | 请求成功 |
| 201 | 创建成功 |
| 400 | 请求参数错误 |
| 401 | 未授权访问 |
| 403 | 禁止访问 |
| 404 | 资源不存在 |
| 409 | 资源冲突 |
| 413 | 请求体过大 |
| 422 | 数据验证失败 |
| 500 | 服务器内部错误 |

### 错误响应格式

```json
{
  "error": "错误描述",
  "code": "ERROR_CODE",
  "details": {
    "field": "具体错误信息"
  }
}
```

### 常见错误代码

| 错误代码 | 描述 |
|----------|------|
| `UNAUTHORIZED` | 未授权访问 |
| `VALIDATION_ERROR` | 数据验证失败 |
| `FILE_TOO_LARGE` | 文件过大 |
| `FILE_NOT_FOUND` | 文件不存在 |
| `CATEGORY_NOT_FOUND` | 分类不存在 |
| `TAG_NOT_FOUND` | 标签不存在 |
| `DUPLICATE_NAME` | 名称重复 |
| `EXPORT_FAILED` | 导出失败 |

## 📝 使用示例

### JavaScript/TypeScript

```typescript
// 获取文件列表
const getFiles = async (page = 1, limit = 20) => {
  const response = await fetch(`/api/files?page=${page}&limit=${limit}`)
  const data = await response.json()
  return data
}

// 上传文件
const uploadFiles = async (files: FileList, categoryId?: string) => {
  const formData = new FormData()
  
  Array.from(files).forEach(file => {
    formData.append('files', file)
  })
  
  if (categoryId) {
    formData.append('categoryId', categoryId)
  }
  
  const response = await fetch('/api/files', {
    method: 'POST',
    body: formData
  })
  
  return response.json()
}

// 创建分类
const createCategory = async (name: string, description?: string) => {
  const response = await fetch('/api/categories', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ name, description })
  })
  
  return response.json()
}
```

### cURL 示例

```bash
# 获取文件列表
curl -X GET "http://localhost:3000/api/files?page=1&limit=10" \
  -H "Cookie: next-auth.session-token=your-session-token"

# 上传文件
curl -X POST "http://localhost:3000/api/files" \
  -H "Cookie: next-auth.session-token=your-session-token" \
  -F "files=@/path/to/file.pdf" \
  -F "categoryId=category-id"

# 创建分类
curl -X POST "http://localhost:3000/api/categories" \
  -H "Content-Type: application/json" \
  -H "Cookie: next-auth.session-token=your-session-token" \
  -d '{"name":"新分类","description":"分类描述"}'
```

## 🔄 版本控制

API 版本通过 URL 路径进行管理：

- 当前版本：`/api/...`
- 未来版本：`/api/v2/...`

## 📈 速率限制

为了保护服务器资源，API 实施了速率限制：

- **文件上传**: 每分钟最多 10 次请求
- **其他 API**: 每分钟最多 100 次请求

超出限制将返回 429 状态码。

## 🔒 安全注意事项

1. **文件上传安全**
   - 文件类型验证
   - 文件大小限制
   - 病毒扫描（计划中）

2. **数据验证**
   - 所有输入都经过验证
   - SQL 注入防护
   - XSS 防护

3. **访问控制**
   - 用户只能访问自己的数据
   - 严格的权限检查

---

如有 API 相关问题，请查看 [GitHub Issues](https://github.com/Irnxy69/Solo/issues) 或提交新的问题。