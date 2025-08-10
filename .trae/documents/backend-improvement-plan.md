# 后端代码完善计划

## 1. 当前状态分析

基于前端代码分析和现有API实现，当前后端已实现的功能：

### 1.1 已实现的API

* ✅ 文件上传 (`POST /api/files/upload`)

* ✅ 文件列表获取 (`GET /api/files`)

* ✅ 文件删除 (`DELETE /api/files`)

* ✅ 文件详情获取 (`GET /api/files/{id}`)

* ✅ 文件信息更新 (`PUT /api/files/{id}`)

* ✅ 文件下载 (`GET /api/files/{id}/download`)

* ✅ 文件统计 (`GET /api/files/stats`)

* ✅ 分类管理 (`GET/POST/PUT/DELETE /api/categories`)

* ✅ 标签管理 (`GET/POST/PUT/DELETE /api/tags`)

### 1.2 缺失的API

* ❌ 文件预览 (`GET /api/files/{id}/preview`)

* ❌ 批量操作API

* ❌ 文件分享功能

## 2. 需要完善的功能

### 2.1 高优先级 - 文件预览API

**问题**: 前端文件详情页面调用了 `/api/files/{id}/preview` 但该API不存在

**解决方案**: 创建文件预览API

**实现要点**:

* 支持图片文件的预览

* 为非图片文件返回默认图标

* 图片缩放和优化

* 安全性检查（用户权限）

**文件路径**: `/src/app/api/files/[id]/preview/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { readFile } from 'fs/promises'
import { join } from 'path'
import sharp from 'sharp' // 需要安装 sharp 包

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      )
    }

    const fileId = params.id

    // 获取文件信息
    const file = await prisma.file.findFirst({
      where: {
        id: fileId,
        userId: session.user.id
      }
    })

    if (!file) {
      return NextResponse.json(
        { error: '文件不存在或无权限访问' },
        { status: 404 }
      )
    }

    // 只为图片文件生成预览
    if (!file.mimeType.startsWith('image/')) {
      return NextResponse.json(
        { error: '该文件类型不支持预览' },
        { status: 400 }
      )
    }

    try {
      const filePath = join(process.cwd(), file.path)
      const fileBuffer = await readFile(filePath)
      
      // 使用 sharp 生成缩略图
      const thumbnail = await sharp(fileBuffer)
        .resize(400, 400, { 
          fit: 'inside',
          withoutEnlargement: true 
        })
        .jpeg({ quality: 80 })
        .toBuffer()

      return new NextResponse(thumbnail, {
        status: 200,
        headers: {
          'Content-Type': 'image/jpeg',
          'Cache-Control': 'public, max-age=31536000'
        }
      })
    } catch (fileError) {
      console.error('File preview error:', fileError)
      return NextResponse.json(
        { error: '预览生成失败' },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error('Preview file error:', error)
    return NextResponse.json(
      { error: '获取预览失败' },
      { status: 500 }
    )
  }
}
```

### 2.2 中优先级 - API响应格式标准化

**问题**: 当前API响应格式不统一

**解决方案**: 统一API响应格式

**实现要点**:

* 创建统一的响应工具函数

* 标准化成功和错误响应

* 添加请求ID追踪

**文件路径**: `/src/lib/api-response.ts`

```typescript
import { NextResponse } from 'next/server'

interface ApiResponse<T = any> {
  success: boolean
  data?: T
  message?: string
  error?: string
  requestId?: string
}

export function successResponse<T>(
  data: T, 
  message?: string, 
  status: number = 200
): NextResponse {
  const response: ApiResponse<T> = {
    success: true,
    data,
    message,
    requestId: generateRequestId()
  }
  
  return NextResponse.json(response, { status })
}

export function errorResponse(
  error: string, 
  status: number = 400
): NextResponse {
  const response: ApiResponse = {
    success: false,
    error,
    requestId: generateRequestId()
  }
  
  return NextResponse.json(response, { status })
}

function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}
```

### 2.3 中优先级 - 文件删除物理文件

**问题**: 当前删除文件只删除数据库记录，不删除物理文件

**解决方案**: 完善文件删除逻辑

**修改文件**: `/src/app/api/files/[id]/route.ts` 和 `/src/app/api/files/route.ts`

```typescript
// 在删除文件的API中添加物理文件删除
import { unlink } from 'fs/promises'
import { join } from 'path'

// 在删除逻辑中添加
try {
  // 删除物理文件
  const filePath = join(process.cwd(), file.path)
  await unlink(filePath)
} catch (fileError) {
  console.warn('Physical file deletion failed:', fileError)
  // 不阻止数据库删除，只记录警告
}
```

### 2.4 低优先级 - 批量操作API

**实现批量删除文件API**:

**文件路径**: `/src/app/api/files/batch/route.ts`

```typescript
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return errorResponse('未授权访问', 401)
    }

    const { fileIds } = await request.json()
    
    if (!Array.isArray(fileIds) || fileIds.length === 0) {
      return errorResponse('文件ID列表不能为空', 400)
    }

    // 验证所有文件都属于当前用户
    const files = await prisma.file.findMany({
      where: {
        id: { in: fileIds },
        userId: session.user.id
      }
    })

    if (files.length !== fileIds.length) {
      return errorResponse('部分文件不存在或无权限删除', 403)
    }

    // 批量删除
    await prisma.file.deleteMany({
      where: {
        id: { in: fileIds },
        userId: session.user.id
      }
    })

    // 删除物理文件
    for (const file of files) {
      try {
        const filePath = join(process.cwd(), file.path)
        await unlink(filePath)
      } catch (error) {
        console.warn(`Failed to delete physical file: ${file.path}`, error)
      }
    }

    return successResponse(
      { deletedCount: files.length },
      `成功删除 ${files.length} 个文件`
    )
  } catch (error) {
    console.error('Batch delete error:', error)
    return errorResponse('批量删除失败', 500)
  }
}
```

## 3. 数据库优化

### 3.1 添加数据库索引

**文件路径**: `/prisma/migrations/add_indexes.sql`

```sql
-- 文件表索引
CREATE INDEX idx_files_user_id ON "File"("userId");
CREATE INDEX idx_files_category_id ON "File"("categoryId");
CREATE INDEX idx_files_mime_type ON "File"("mimeType");
CREATE INDEX idx_files_uploaded_at ON "File"("uploadedAt" DESC);
CREATE INDEX idx_files_size ON "File"("size");

-- 分类表索引
CREATE INDEX idx_categories_user_id ON "Category"("userId");
CREATE INDEX idx_categories_name ON "Category"("name");

-- 标签表索引
CREATE INDEX idx_tags_user_id ON "Tag"("userId");
CREATE INDEX idx_tags_name ON "Tag"("name");

-- 文件标签关联表索引
CREATE INDEX idx_file_tags_file_id ON "FileTag"("fileId");
CREATE INDEX idx_file_tags_tag_id ON "FileTag"("tagId");
```

### 3.2 数据库查询优化

**优化文件列表查询**:

```typescript
// 在 /src/app/api/files/route.ts 中优化查询
const files = await prisma.file.findMany({
  where: {
    userId: session.user.id,
    ...(search && {
      originalName: {
        contains: search,
        mode: 'insensitive'
      }
    }),
    ...(categoryId && { categoryId }),
    ...(mimeType && { mimeType: { startsWith: mimeType } })
  },
  include: {
    category: {
      select: {
        id: true,
        name: true,
        color: true
      }
    },
    tags: {
      include: {
        tag: {
          select: {
            id: true,
            name: true,
            color: true
          }
        }
      }
    }
  },
  orderBy: {
    [sortBy]: sortOrder
  },
  skip: (page - 1) * limit,
  take: limit
})
```

## 4. 安全性增强

### 4.1 文件类型验证

**增强文件上传安全性**:

```typescript
// 在 /src/app/api/files/upload/route.ts 中添加
const ALLOWED_MIME_TYPES = [
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'application/pdf', 'text/plain', 'text/csv',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'video/mp4', 'video/avi', 'video/mov',
  'audio/mp3', 'audio/wav', 'audio/ogg'
]

const DANGEROUS_EXTENSIONS = ['.exe', '.bat', '.cmd', '.scr', '.pif', '.com']

function validateFile(file: File): { valid: boolean; error?: string } {
  // 检查MIME类型
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return { valid: false, error: '不支持的文件类型' }
  }
  
  // 检查文件扩展名
  const extension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'))
  if (DANGEROUS_EXTENSIONS.includes(extension)) {
    return { valid: false, error: '危险的文件类型' }
  }
  
  return { valid: true }
}
```

### 4.2 文件路径安全

**防止路径遍历攻击**:

```typescript
import path from 'path'

function sanitizeFilename(filename: string): string {
  // 移除危险字符
  return filename.replace(/[^a-zA-Z0-9.-]/g, '_')
}

function validateFilePath(filePath: string): boolean {
  const normalizedPath = path.normalize(filePath)
  const uploadsDir = path.join(process.cwd(), 'uploads')
  
  // 确保文件路径在uploads目录内
  return normalizedPath.startsWith(uploadsDir)
}
```

## 5. 性能优化

### 5.1 文件缓存策略

**实现文件缓存**:

```typescript
// 在文件下载和预览API中添加缓存头
const headers = new Headers()
headers.set('Cache-Control', 'public, max-age=31536000') // 1年缓存
headers.set('ETag', `"${file.id}-${file.updatedAt.getTime()}"`)

// 检查If-None-Match头
const ifNoneMatch = request.headers.get('If-None-Match')
if (ifNoneMatch === `"${file.id}-${file.updatedAt.getTime()}"`) {
  return new NextResponse(null, { status: 304 })
}
```

### 5.2 分页优化

**实现游标分页**:

```typescript
// 对于大数据集，使用游标分页替代偏移分页
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const cursor = searchParams.get('cursor')
  const limit = parseInt(searchParams.get('limit') || '20')
  
  const files = await prisma.file.findMany({
    where: {
      userId: session.user.id,
      ...(cursor && {
        id: {
          lt: cursor
        }
      })
    },
    orderBy: {
      id: 'desc'
    },
    take: limit + 1 // 多取一个用于判断是否有下一页
  })
  
  const hasNextPage = files.length > limit
  const items = hasNextPage ? files.slice(0, -1) : files
  const nextCursor = hasNextPage ? items[items.length - 1].id : null
  
  return NextResponse.json({
    files: items,
    pagination: {
      hasNextPage,
      nextCursor
    }
  })
}
```

## 6. 错误处理和日志

### 6.1 统一错误处理

**创建错误处理中间件**:

```typescript
// /src/lib/error-handler.ts
export class ApiError extends Error {
  constructor(
    public message: string,
    public statusCode: number = 500,
    public code?: string
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function handleApiError(error: unknown): NextResponse {
  console.error('API Error:', error)
  
  if (error instanceof ApiError) {
    return errorResponse(error.message, error.statusCode)
  }
  
  if (error instanceof z.ZodError) {
    return errorResponse(error.issues[0].message, 400)
  }
  
  return errorResponse('服务器内部错误', 500)
}
```

### 6.2 请求日志

**添加请求日志记录**:

```typescript
// /src/lib/logger.ts
export function logRequest(request: NextRequest, response: NextResponse) {
  const log = {
    timestamp: new Date().toISOString(),
    method: request.method,
    url: request.url,
    status: response.status,
    userAgent: request.headers.get('user-agent'),
    ip: request.headers.get('x-forwarded-for') || 'unknown'
  }
  
  console.log(JSON.stringify(log))
}
```

## 7. 部署和环境配置

### 7.1 环境变量完善

**添加到** **`.env.example`**:

```env
# 文件上传配置
MAX_FILE_SIZE=10485760  # 10MB
UPLOAD_DIR=uploads

# 缓存配置
FILE_CACHE_TTL=31536000  # 1年

# 安全配置
ALLOWED_ORIGINS=http://localhost:3000
CSRF_SECRET=your-csrf-secret

# 日志配置
LOG_LEVEL=info
LOG_FILE=logs/app.log
```

### 7.2 Docker配置

**创建** **`Dockerfile`**:

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

# 创建uploads目录
RUN mkdir -p uploads

EXPOSE 3000

CMD ["npm", "start"]
```

## 8. 实施优先级

### 第一阶段（立即实施）

1. ✅ 文件预览API实现
2. ✅ 文件删除物理文件完善
3. ✅ 基础安全性验证

### 第二阶段（1-2周内）

1. API响应格式标准化
2. 数据库索引优化
3. 错误处理完善

### 第三阶段（1个月内）

1. 批量操作API
2. 性能优化（缓存、分页）
3. 完整的日志系统

### 第四阶段（长期规划）

1. 文件分享功能
2. 云存储集成
3. 高级搜索功能
4. 文件版本控制

## 9. 依赖包安装

需要安装的新依赖：

```bash
npm install sharp  # 图片处理
npm install @types/sharp  # TypeScript类型
```

## 10. 测试建议

### 10.1 单元测试

* API端点测试

* 文件处理函数测试

* 权限验证测试

### 10.2 集成测试

* 文件上传流程测试

* 用户权限测试

* 数据库操作测试

### 10.3 性能测试

* 大文件上传测试

* 并发请求测试

* 数据库查询性能测试

