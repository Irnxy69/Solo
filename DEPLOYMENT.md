# 部署指南

本文档详细介绍如何将 Solo 文件管理系统部署到不同的平台。

## 🚀 部署平台选择

### 1. Vercel (推荐)

Vercel 是 Next.js 的官方部署平台，提供最佳的性能和开发体验。

#### 部署步骤

1. **准备工作**
   - 确保代码已推送到 GitHub 仓库
   - 注册 [Vercel](https://vercel.com) 账号

2. **连接仓库**
   - 登录 Vercel 控制台
   - 点击 "New Project"
   - 选择 GitHub 仓库 `Irnxy69/Solo`
   - 点击 "Import"

3. **环境变量配置**
   在 Vercel 项目设置中添加以下环境变量：
   ```
   DATABASE_URL=file:./prod.db
   NEXTAUTH_URL=https://your-app.vercel.app
   NEXTAUTH_SECRET=your-production-secret
   GITHUB_CLIENT_ID=your-github-client-id
   GITHUB_CLIENT_SECRET=your-github-client-secret
   ```

4. **数据库配置**
   - 对于生产环境，建议使用 PostgreSQL 或 MySQL
   - 可以使用 [PlanetScale](https://planetscale.com) 或 [Supabase](https://supabase.com)
   - 更新 `DATABASE_URL` 为实际数据库连接字符串

5. **部署**
   - 点击 "Deploy" 开始部署
   - 等待构建完成
   - 访问生成的 URL 查看应用

### 2. Netlify

#### 部署步骤

1. **准备工作**
   - 注册 [Netlify](https://netlify.com) 账号
   - 安装 Netlify CLI: `npm install -g netlify-cli`

2. **构建配置**
   创建 `netlify.toml` 文件：
   ```toml
   [build]
     command = "npm run build"
     publish = ".next"

   [build.environment]
     NODE_VERSION = "18"

   [[redirects]]
     from = "/*"
     to = "/index.html"
     status = 200
   ```

3. **部署**
   ```bash
   netlify login
   netlify init
   netlify deploy --prod
   ```

### 3. Railway

#### 部署步骤

1. **准备工作**
   - 注册 [Railway](https://railway.app) 账号
   - 安装 Railway CLI: `npm install -g @railway/cli`

2. **部署**
   ```bash
   railway login
   railway init
   railway up
   ```

3. **环境变量**
   在 Railway 控制台中配置环境变量

### 4. 自托管 (VPS/服务器)

#### 使用 PM2 部署

1. **服务器准备**
   ```bash
   # 安装 Node.js
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt-get install -y nodejs

   # 安装 PM2
   npm install -g pm2
   ```

2. **代码部署**
   ```bash
   # 克隆代码
   git clone https://github.com/Irnxy69/Solo.git
   cd Solo

   # 安装依赖
   npm install

   # 构建项目
   npm run build

   # 配置环境变量
   cp .env.example .env.local
   # 编辑 .env.local 文件

   # 初始化数据库
   npx prisma generate
   npx prisma db push
   ```

3. **PM2 配置**
   创建 `ecosystem.config.js`：
   ```javascript
   module.exports = {
     apps: [{
       name: 'solo-file-manager',
       script: 'npm',
       args: 'start',
       cwd: '/path/to/Solo',
       env: {
         NODE_ENV: 'production',
         PORT: 3000
       }
     }]
   }
   ```

4. **启动应用**
   ```bash
   pm2 start ecosystem.config.js
   pm2 save
   pm2 startup
   ```

#### 使用 Docker 部署

1. **创建 Dockerfile**
   ```dockerfile
   FROM node:18-alpine

   WORKDIR /app

   COPY package*.json ./
   RUN npm ci --only=production

   COPY . .
   RUN npm run build

   EXPOSE 3000

   CMD ["npm", "start"]
   ```

2. **创建 docker-compose.yml**
   ```yaml
   version: '3.8'
   services:
     app:
       build: .
       ports:
         - "3000:3000"
       environment:
         - NODE_ENV=production
         - DATABASE_URL=file:./prod.db
         - NEXTAUTH_URL=http://localhost:3000
         - NEXTAUTH_SECRET=your-secret
       volumes:
         - ./uploads:/app/uploads
         - ./temp:/app/temp
   ```

3. **部署**
   ```bash
   docker-compose up -d
   ```

## 🗄️ 数据库配置

### 生产环境数据库选择

#### PostgreSQL (推荐)

1. **PlanetScale**
   ```env
   DATABASE_URL="mysql://username:password@host:port/database?sslaccept=strict"
   ```

2. **Supabase**
   ```env
   DATABASE_URL="postgresql://username:password@host:port/database"
   ```

3. **自托管 PostgreSQL**
   ```bash
   # 安装 PostgreSQL
   sudo apt-get install postgresql postgresql-contrib

   # 创建数据库和用户
   sudo -u postgres createuser --interactive
   sudo -u postgres createdb solo_db
   ```

#### 数据库迁移

```bash
# 生成 Prisma 客户端
npx prisma generate

# 推送数据库架构
npx prisma db push

# 或使用迁移
npx prisma migrate deploy
```

## 🔧 环境变量配置

### 必需的环境变量

```env
# 数据库连接
DATABASE_URL="your-database-url"

# NextAuth 配置
NEXTAUTH_URL="https://your-domain.com"
NEXTAUTH_SECRET="your-production-secret"

# OAuth 提供商
GITHUB_CLIENT_ID="your-github-client-id"
GITHUB_CLIENT_SECRET="your-github-client-secret"
```

### 可选的环境变量

```env
# 文件上传配置
MAX_FILE_SIZE=10485760
UPLOAD_DIR="./uploads"
TEMP_DIR="./temp"

# 应用配置
APP_NAME="Solo File Manager"
APP_URL="https://your-domain.com"
```

## 🔒 安全配置

### HTTPS 配置

1. **使用 Let's Encrypt**
   ```bash
   sudo apt-get install certbot
   sudo certbot --nginx -d your-domain.com
   ```

2. **Nginx 配置**
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;
       return 301 https://$server_name$request_uri;
   }

   server {
       listen 443 ssl;
       server_name your-domain.com;

       ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
       ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

### 文件权限

```bash
# 设置上传目录权限
chmod 755 uploads/
chmod 755 temp/

# 设置应用文件权限
chown -R www-data:www-data /path/to/Solo
```

## 📊 监控和日志

### PM2 监控

```bash
# 查看应用状态
pm2 status

# 查看日志
pm2 logs

# 监控面板
pm2 monit
```

### 日志配置

在 `next.config.js` 中配置日志：

```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    logging: {
      level: 'info',
    },
  },
}

module.exports = nextConfig
```

## 🔄 更新部署

### 自动部署 (GitHub Actions)

创建 `.github/workflows/deploy.yml`：

```yaml
name: Deploy to Production

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v2
    
    - name: Setup Node.js
      uses: actions/setup-node@v2
      with:
        node-version: '18'
        
    - name: Install dependencies
      run: npm ci
      
    - name: Build
      run: npm run build
      
    - name: Deploy to Vercel
      uses: amondnet/vercel-action@v20
      with:
        vercel-token: ${{ secrets.VERCEL_TOKEN }}
        vercel-org-id: ${{ secrets.ORG_ID }}
        vercel-project-id: ${{ secrets.PROJECT_ID }}
        vercel-args: '--prod'
```

### 手动更新

```bash
# 拉取最新代码
git pull origin main

# 安装新依赖
npm install

# 重新构建
npm run build

# 重启应用
pm2 restart solo-file-manager
```

## 🚨 故障排除

### 常见问题

1. **数据库连接失败**
   - 检查 `DATABASE_URL` 是否正确
   - 确认数据库服务正在运行
   - 检查网络连接和防火墙设置

2. **文件上传失败**
   - 检查上传目录权限
   - 确认磁盘空间充足
   - 检查文件大小限制

3. **认证问题**
   - 验证 `NEXTAUTH_SECRET` 是否设置
   - 检查 OAuth 应用配置
   - 确认回调 URL 正确

### 性能优化

1. **启用压缩**
   ```javascript
   // next.config.js
   const nextConfig = {
     compress: true,
   }
   ```

2. **CDN 配置**
   - 使用 Vercel 的边缘网络
   - 或配置 CloudFlare CDN

3. **数据库优化**
   - 添加适当的索引
   - 使用连接池
   - 定期清理过期数据

---

如有部署问题，请查看 [GitHub Issues](https://github.com/Irnxy69/Solo/issues) 或提交新的问题。