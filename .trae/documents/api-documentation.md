# 文件管理系统 API 文档

## 1. 概述

本文档描述了文件管理系统的所有API端点，包括文件上传、下载、管理，以及分类和标签系统。

### 基础信息

* **基础URL**: `http://localhost:3000/api`

* **认证方式**: NextAuth.js Session-based Authentication

* **数据格式**: JSON

* **文件上传**: multipart/form-data

### 通用响应格式

**成功响应**:

```json
{
  "message": "操作成功",
  "data": {}
}
```

**错误响应**:

```json
{
  "error": "错误描述"
}
```

## 2. 认证要求

所有API端点都需要用户认证。系统使用NextAuth.js进行会话管理，需要在请求中包含有效的会话cookie。

**认证失败响应** (401):

```json
{
  "error": "未授权访问"
}
```

## 3. 文件管理 API

### 3.1 文件上传

**端点**: `POST /api/files/upload`

**描述**: 上传文件到系统

**请求格式**: `multipart/form-data`

**请求参数**:

| 参数名        | 类型     | 必需 | 描述        |
| ---------- | ------ | -- | --------- |
| file       | File   | 是  | 要上传的文件    |
| categoryId | string | 否  | 分类ID      |
| tags       | string | 否  | 标签列表，逗号分隔 |

**文件限制**:

* 最大文件大小: 10MB

* 支持所有文件类型

**成功响应** (201):

```json
{
  "message": "文件上传成功",
  "file": {
    "id": "uuid",
    "filename": "unique-filename.ext",
    "originalName": "original-name.ext",
    "path": "/uploads/unique-filename.ext",
    "size": 1024,
    "mimeType": "image/jpeg",
    "userId": "user-id",
    "categoryId": "category-id",
    "uploadedAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z",
    "category": {
      "id": "category-id",
      "name": "分类名称",
      "color": "#3B82F6"
    },
    "tags": [
      {
        "tag": {
          "id": "tag-id",
          "name": "标签名称",
          "color": "#10B981"
        }
      }
    ]
  }
}
```

**错误响应**:

* 400: 文件大小超限或未选择文件

* 401: 未授权访问

* 500: 服务器错误

### 3.2 获取文件列表

**端点**: `GET /api/files`

**描述**: 获取用户的文件列表，支持分页、搜索和筛选

**查询参数**:

| 参数名        | 类型     | 必需 | 描述                            |
| ---------- | ------ | -- | ----------------------------- |
| page       | number | 否  | 页码，默认1                        |
| limit      | number | 否  | 每页数量，默认20                     |
| search     | string | 否  | 搜索关键词                         |
| categoryId | string | 否  | 分类ID筛选                        |
| mimeType   | string | 否  | MIME类型筛选                      |
| sortBy     | string | 否  | 排序字段 (uploadedAt, size, name) |
| sortOrder  | string | 否  | 排序方向 (asc, desc)              |

**成功响应** (200):

```json
{
  "files": [
    {
      "id": "uuid",
      "filename": "unique-filename.ext",
      "originalName": "original-name.ext",
      "size": 1024,
      "mimeType": "image/jpeg",
      "uploadedAt": "2024-01-01T00:00:00.000Z",
      "category": {
        "id": "category-id",
        "name": "分类名称",
        "color": "#3B82F6"
      },
      "tags": [
        {
          "tag": {
            "id": "tag-id",
            "name": "标签名称",
            "color": "#10B981"
          }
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

### 3.3 删除文件

**端点**: `DELETE /api/files`

**描述**: 删除指定文件

**查询参数**:

| 参数名 | 类型     | 必需 | 描述   |
| --- | ------ | -- | ---- |
| id  | string | 是  | 文件ID |

**成功响应** (200):

```json
{
  "message": "文件删除成功"
}
```

**错误响应**:

* 404: 文件不存在或无权限

* 500: 删除失败

### 3.4 获取文件详情

**端点**: `GET /api/files/{id}`

**描述**: 获取指定文件的详细信息

**路径参数**:

| 参数名 | 类型     | 必需 | 描述   |
| --- | ------ | -- | ---- |
| id  | string | 是  | 文件ID |

**成功响应** (200):

```json
{
  "id": "uuid",
  "filename": "unique-filename.ext",
  "originalName": "original-name.ext",
  "path": "/uploads/unique-filename.ext",
  "size": 1024,
  "mimeType": "image/jpeg",
  "uploadedAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z",
  "category": {
    "id": "category-id",
    "name": "分类名称",
    "color": "#3B82F6"
  },
  "tags": [
    {
      "tag": {
        "id": "tag-id",
        "name": "标签名称",
        "color": "#10B981"
      }
    }
  ],
  "user": {
    "id": "user-id",
    "name": "用户名",
    "email": "user@example.com"
  }
}
```

### 3.5 更新文件信息

**端点**: `PUT /api/files/{id}`

**描述**: 更新文件的分类和标签信息

**路径参数**:

| 参数名 | 类型     | 必需 | 描述   |
| --- | ------ | -- | ---- |
| id  | string | 是  | 文件ID |

**请求体**:

```json
{
  "categoryId": "category-id",
  "tags": ["标签1", "标签2"]
}
```

**成功响应** (200):

```json
{
  "message": "文件更新成功",
  "file": {
    // 文件详情对象
  }
}
```

### 3.6 文件下载

**端点**: `GET /api/files/{id}/download`

**描述**: 下载指定文件

**路径参数**:

| 参数名 | 类型     | 必需 | 描述   |
| --- | ------ | -- | ---- |
| id  | string | 是  | 文件ID |

**成功响应** (200):

* 返回文件二进制数据

* Content-Type: 文件的MIME类型

* Content-Disposition: attachment; filename="原始文件名"

* Content-Length: 文件大小

### 3.7 文件预览 (待实现)

**端点**: `GET /api/files/{id}/preview`

**描述**: 获取文件预览（主要用于图片）

**路径参数**:

| 参数名 | 类型     | 必需 | 描述   |
| --- | ------ | -- | ---- |
| id  | string | 是  | 文件ID |

**成功响应** (200):

* 返回预览图片数据

* Content-Type: image/\*

### 3.8 文件统计

**端点**: `GET /api/files/stats`

**描述**: 获取用户文件统计信息

**成功响应** (200):

```json
{
  "total": 100,
  "images": 45,
  "documents": 30,
  "videos": 15,
  "audio": 5,
  "others": 5
}
```

## 4. 分类管理 API

### 4.1 获取分类列表

**端点**: `GET /api/categories`

**描述**: 获取用户的所有分类

**成功响应** (200):

```json
{
  "categories": [
    {
      "id": "uuid",
      "name": "分类名称",
      "description": "分类描述",
      "color": "#3B82F6",
      "userId": "user-id",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z",
      "_count": {
        "files": 10
      }
    }
  ]
}
```

### 4.2 创建分类

**端点**: `POST /api/categories`

**描述**: 创建新的分类

**请求体**:

```json
{
  "name": "分类名称",
  "description": "分类描述"
}
```

**验证规则**:

* name: 必需，1-50个字符

* description: 可选

**成功响应** (201):

```json
{
  "message": "分类创建成功",
  "category": {
    "id": "uuid",
    "name": "分类名称",
    "description": "分类描述",
    "color": "#3B82F6",
    "userId": "user-id",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

**错误响应**:

* 400: 分类名称已存在或验证失败

### 4.3 更新分类

**端点**: `PUT /api/categories`

**描述**: 更新指定分类

**查询参数**:

| 参数名 | 类型     | 必需 | 描述   |
| --- | ------ | -- | ---- |
| id  | string | 是  | 分类ID |

**请求体**:

```json
{
  "name": "新分类名称",
  "description": "新分类描述"
}
```

**成功响应** (200):

```json
{
  "message": "分类更新成功",
  "category": {
    // 更新后的分类对象
  }
}
```

### 4.4 删除分类

**端点**: `DELETE /api/categories`

**描述**: 删除指定分类

**查询参数**:

| 参数名 | 类型     | 必需 | 描述   |
| --- | ------ | -- | ---- |
| id  | string | 是  | 分类ID |

**成功响应** (200):

```json
{
  "message": "分类删除成功"
}
```

## 5. 标签管理 API

### 5.1 获取标签列表

**端点**: `GET /api/tags`

**描述**: 获取用户的所有标签，支持搜索

**查询参数**:

| 参数名    | 类型     | 必需 | 描述    |
| ------ | ------ | -- | ----- |
| search | string | 否  | 搜索关键词 |

**成功响应** (200):

```json
{
  "tags": [
    {
      "id": "uuid",
      "name": "标签名称",
      "color": "#10B981",
      "userId": "user-id",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z",
      "_count": {
        "files": 5
      }
    }
  ]
}
```

### 5.2 创建标签

**端点**: `POST /api/tags`

**描述**: 创建新的标签

**请求体**:

```json
{
  "name": "标签名称"
}
```

**验证规则**:

* name: 必需，1-30个字符

**成功响应** (201):

```json
{
  "message": "标签创建成功",
  "tag": {
    "id": "uuid",
    "name": "标签名称",
    "color": "#10B981",
    "userId": "user-id",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### 5.3 更新标签

**端点**: `PUT /api/tags`

**描述**: 更新指定标签

**查询参数**:

| 参数名 | 类型     | 必需 | 描述   |
| --- | ------ | -- | ---- |
| id  | string | 是  | 标签ID |

**请求体**:

```json
{
  "name": "新标签名称"
}
```

**成功响应** (200):

```json
{
  "message": "标签更新成功",
  "tag": {
    // 更新后的标签对象
  }
}
```

### 5.4 删除标签

**端点**: `DELETE /api/tags`

**描述**: 删除指定标签

**查询参数**:

| 参数名 | 类型     | 必需 | 描述   |
| --- | ------ | -- | ---- |
| id  | string | 是  | 标签ID |

**成功响应** (200):

```json
{
  "message": "标签删除成功"
}
```

## 6. 数据模型

### 6.1 文件模型 (File)

```typescript
interface File {
  id: string
  filename: string          // 存储的文件名
  originalName: string       // 原始文件名
  path: string              // 文件路径
  size: number              // 文件大小（字节）
  mimeType: string          // MIME类型
  userId: string            // 用户ID
  categoryId?: string       // 分类ID（可选）
  uploadedAt: Date          // 上传时间
  updatedAt: Date           // 更新时间
  
  // 关联关系
  user: User
  category?: Category
  tags: FileTag[]
}
```

### 6.2 分类模型 (Category)

```typescript
interface Category {
  id: string
  name: string              // 分类名称
  description?: string      // 分类描述
  color: string            // 分类颜色
  userId: string           // 用户ID
  createdAt: Date          // 创建时间
  updatedAt: Date          // 更新时间
  
  // 关联关系
  user: User
  files: File[]
}
```

### 6.3 标签模型 (Tag)

```typescript
interface Tag {
  id: string
  name: string             // 标签名称
  color: string           // 标签颜色
  userId: string          // 用户ID
  createdAt: Date         // 创建时间
  updatedAt: Date         // 更新时间
  
  // 关联关系
  user: User
  files: FileTag[]
}
```

### 6.4 文件标签关联模型 (FileTag)

```typescript
interface FileTag {
  id: string
  fileId: string          // 文件ID
  tagId: string           // 标签ID
  createdAt: Date         // 创建时间
  
  // 关联关系
  file: File
  tag: Tag
}
```

### 6.5 用户模型 (User)

```typescript
interface User {
  id: string
  name?: string           // 用户名
  email: string           // 邮箱
  emailVerified?: Date    // 邮箱验证时间
  image?: string          // 头像
  createdAt: Date         // 创建时间
  updatedAt: Date         // 更新时间
  
  // 关联关系
  files: File[]
  categories: Category[]
  tags: Tag[]
}
```

## 7. 错误处理

### 7.1 HTTP状态码

* **200**: 成功

* **201**: 创建成功

* **400**: 请求参数错误

* **401**: 未授权访问

* **404**: 资源不存在

* **500**: 服务器内部错误

### 7.2 常见错误

**文件上传错误**:

* 文件大小超过10MB限制

* 未选择文件

* 磁盘空间不足

**权限错误**:

* 未登录用户访问

* 访问其他用户的文件

* 修改其他用户的分类/标签

**数据验证错误**:

* 分类名称重复

* 标签名称重复

* 字段长度超限

## 8. 待实现功能

### 8.1 文件预览API

* 图片缩略图生成

* 文档预览

* 视频封面提取

### 8.2 批量操作API

* 批量删除文件

* 批量移动分类

* 批量添加标签

### 8.3 文件分享API

* 生成分享链接

* 设置分享权限

* 分享链接管理

### 8.4 搜索优化

* 全文搜索

* 高级筛选

* 搜索历史

### 8.5 存储优化

* 云存储集成

* 文件压缩

* 重复文件检测

