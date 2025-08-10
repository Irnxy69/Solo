# Solo 文件管理系统

一个现代化的个人文件管理系统，提供文件上传、分类管理、标签系统、智能搜索和批量导出等功能。

## 🚀 主要功能

- **文件上传与管理** - 支持多种文件格式的上传和管理
- **智能分类系统** - 自定义分类，轻松组织文件
- **标签系统** - 灵活的标签管理，快速定位文件
- **文件类型统计** - 按类型（图片、文档、视频、音频等）统计和管理
- **批量导出** - 支持按分类或文件类型批量导出
- **全文搜索** - 快速搜索文件名和内容
- **用户认证** - 安全的用户登录和权限管理
- **响应式设计** - 完美适配桌面和移动设备

## 🛠 技术栈

### 前端
- **Next.js 14** - React 全栈框架
- **TypeScript** - 类型安全的 JavaScript
- **Tailwind CSS** - 实用优先的 CSS 框架
- **Lucide React** - 现代化图标库
- **React Hook Form** - 高性能表单库

### 后端
- **Next.js API Routes** - 服务端 API
- **Prisma** - 现代化数据库 ORM
- **SQLite** - 轻量级数据库
- **NextAuth.js** - 身份验证解决方案

### 工具库
- **Archiver** - 文件压缩
- **UUID** - 唯一标识符生成
- **Zod** - 数据验证

## 📦 安装部署

### 环境要求
- Node.js 18.0 或更高版本
- npm 或 yarn 包管理器

### 本地开发

1. **克隆项目**
```bash
git clone https://github.com/Irnxy69/Solo.git
cd Solo
```

2. **安装依赖**
```bash
npm install
# 或
yarn install
```

3. **环境配置**
```bash
cp .env.example .env.local
```

编辑 `.env.local` 文件，配置必要的环境变量：
```env
# 数据库
DATABASE_URL="file:./dev.db"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key"

# GitHub OAuth (可选)
GITHUB_CLIENT_ID="your-github-client-id"
GITHUB_CLIENT_SECRET="your-github-client-secret"
```

4. **数据库初始化**
```bash
npx prisma generate
npx prisma db push
```

5. **启动开发服务器**
```bash
npm run dev
# 或
yarn dev
```

访问 [http://localhost:3000](http://localhost:3000) 查看应用。

### 生产部署

1. **构建项目**
```bash
npm run build
```

2. **启动生产服务器**
```bash
npm start
```

## 📖 使用指南

### 用户注册与登录
1. 访问首页，点击「登录」按钮
2. 支持 GitHub OAuth 登录或邮箱注册
3. 登录后即可开始使用文件管理功能

### 文件上传
1. 点击「上传文件」按钮
2. 选择要上传的文件（支持多选）
3. 可选择分类和添加标签
4. 点击「开始上传」完成上传

### 分类管理
1. 进入「分类管理」页面
2. 点击「新建分类」创建自定义分类
3. 可以编辑、删除现有分类
4. 支持按分类导出文件

### 文件类型统计
- 系统自动统计不同类型文件数量
- 支持按文件类型筛选和导出
- 包括：图片、文档、视频、音频、其他

### 标签系统
1. 在「标签管理」页面管理标签
2. 上传文件时可添加标签
3. 支持按标签搜索和筛选文件

### 文件搜索
- 在搜索框输入关键词
- 支持按文件名、标签搜索
- 可结合分类和文件类型筛选

### 批量导出
- 按分类导出：在分类管理页面点击导出按钮
- 按文件类型导出：在文件类型统计区域点击导出
- 导出进度实时显示，完成后自动下载

## 🔌 API 文档

### 文件相关
- `GET /api/files` - 获取文件列表
- `POST /api/files` - 上传文件
- `PUT /api/files/[id]` - 更新文件信息
- `DELETE /api/files/[id]` - 删除文件
- `GET /api/files/stats` - 获取文件统计信息
- `POST /api/files/export-by-type` - 按类型导出文件

### 分类相关
- `GET /api/categories` - 获取分类列表
- `POST /api/categories` - 创建分类
- `PUT /api/categories` - 更新分类
- `DELETE /api/categories` - 删除分类
- `POST /api/categories/[id]/export` - 导出分类文件

### 标签相关
- `GET /api/tags` - 获取标签列表
- `POST /api/tags` - 创建标签
- `PUT /api/tags` - 更新标签
- `DELETE /api/tags` - 删除标签

### 导出相关
- `GET /api/export/[taskId]` - 获取导出任务状态
- `GET /api/export/[taskId]/download` - 下载导出文件

## 📁 项目结构

```
Solo/
├── src/
│   ├── app/                 # Next.js App Router
│   │   ├── api/             # API 路由
│   │   ├── auth/            # 认证页面
│   │   ├── categories/      # 分类管理
│   │   ├── files/           # 文件管理
│   │   ├── tags/            # 标签管理
│   │   ├── upload/          # 文件上传
│   │   └── layout.tsx       # 根布局
│   ├── components/          # React 组件
│   │   ├── layout/          # 布局组件
│   │   ├── providers/       # 上下文提供者
│   │   └── ui/              # UI 组件
│   ├── lib/                 # 工具库
│   │   ├── auth.ts          # 认证配置
│   │   ├── prisma.ts        # 数据库连接
│   │   └── utils.ts         # 工具函数
│   └── types/               # TypeScript 类型定义
├── prisma/                  # 数据库相关
│   ├── schema.prisma        # 数据库模式
│   └── migrations/          # 数据库迁移
├── uploads/                 # 上传文件存储
├── temp/                    # 临时文件
└── public/                  # 静态资源
```

## 🗄️ 数据库模式

### 主要数据表
- **User** - 用户信息
- **File** - 文件信息
- **Category** - 分类信息
- **Tag** - 标签信息
- **FileTag** - 文件标签关联
- **ExportTask** - 导出任务
- **SyncSetting** - 同步设置
- **SyncLog** - 同步日志

## 🤝 贡献指南

欢迎贡献代码！请遵循以下步骤：

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

### 开发规范
- 使用 TypeScript 进行类型安全开发
- 遵循 ESLint 代码规范
- 编写清晰的提交信息
- 添加必要的测试用例

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情。

## 🙏 致谢

感谢以下开源项目：
- [Next.js](https://nextjs.org/)
- [Prisma](https://www.prisma.io/)
- [Tailwind CSS](https://tailwindcss.com/)
- [NextAuth.js](https://next-auth.js.org/)
- [Lucide](https://lucide.dev/)

## 📞 联系方式

如有问题或建议，请通过以下方式联系：
- GitHub Issues: [提交问题](https://github.com/Irnxy69/Solo/issues)
- Email: [your-email@example.com](mailto:your-email@example.com)

---

⭐ 如果这个项目对你有帮助，请给它一个星标！