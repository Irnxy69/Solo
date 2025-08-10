# 贡献指南

感谢您对 Solo 文件管理系统的关注！我们欢迎所有形式的贡献，包括但不限于代码、文档、问题报告和功能建议。

## 🤝 如何贡献

### 报告问题

如果您发现了 bug 或有功能建议，请：

1. 首先搜索 [现有 Issues](https://github.com/Irnxy69/Solo/issues) 确认问题未被报告
2. 如果是新问题，请创建一个新的 Issue
3. 使用清晰的标题和详细的描述
4. 如果是 bug，请提供复现步骤和环境信息

### 提交代码

#### 开发环境设置

1. **Fork 仓库**
   ```bash
   # 点击 GitHub 页面上的 Fork 按钮
   # 然后克隆您的 fork
   git clone https://github.com/YOUR_USERNAME/Solo.git
   cd Solo
   ```

2. **添加上游仓库**
   ```bash
   git remote add upstream https://github.com/Irnxy69/Solo.git
   ```

3. **安装依赖**
   ```bash
   npm install
   ```

4. **环境配置**
   ```bash
   cp .env.example .env.local
   # 编辑 .env.local 文件，配置必要的环境变量
   ```

5. **数据库设置**
   ```bash
   npx prisma generate
   npx prisma db push
   ```

6. **启动开发服务器**
   ```bash
   npm run dev
   ```

#### 开发流程

1. **创建功能分支**
   ```bash
   git checkout -b feature/your-feature-name
   # 或
   git checkout -b fix/your-bug-fix
   ```

2. **进行开发**
   - 遵循项目的代码规范
   - 编写清晰的代码注释
   - 确保代码通过 ESLint 检查

3. **测试您的更改**
   ```bash
   npm run lint
   npm run type-check
   npm run build
   ```

4. **提交更改**
   ```bash
   git add .
   git commit -m "feat: add new feature" # 使用语义化提交信息
   ```

5. **推送到您的 fork**
   ```bash
   git push origin feature/your-feature-name
   ```

6. **创建 Pull Request**
   - 访问 GitHub 上的原仓库
   - 点击 "New Pull Request"
   - 选择您的分支
   - 填写 PR 模板

## 📝 代码规范

### TypeScript

- 使用 TypeScript 进行类型安全开发
- 为所有函数和组件定义明确的类型
- 避免使用 `any` 类型

```typescript
// ✅ 好的示例
interface User {
  id: string
  name: string
  email: string
}

const getUser = async (id: string): Promise<User | null> => {
  // 实现
}

// ❌ 避免
const getUser = async (id: any): Promise<any> => {
  // 实现
}
```

### React 组件

- 使用函数组件和 Hooks
- 组件名使用 PascalCase
- 文件名使用 kebab-case 或 PascalCase

```tsx
// ✅ 好的示例
interface FileCardProps {
  file: File
  onDelete: (id: string) => void
}

const FileCard: React.FC<FileCardProps> = ({ file, onDelete }) => {
  return (
    <div className="file-card">
      {/* 组件内容 */}
    </div>
  )
}

export default FileCard
```

### CSS/Tailwind

- 优先使用 Tailwind CSS 类
- 保持类名简洁和语义化
- 使用响应式设计

```tsx
// ✅ 好的示例
<div className="flex flex-col space-y-4 p-6 bg-white rounded-lg shadow-sm">
  <h2 className="text-xl font-semibold text-gray-900">标题</h2>
  <p className="text-gray-600">描述文本</p>
</div>
```

### API 路由

- 使用适当的 HTTP 状态码
- 实现错误处理
- 添加输入验证

```typescript
// ✅ 好的示例
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const validatedData = schema.parse(body)
    
    // 处理逻辑
    
    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    )
  }
}
```

## 📋 提交信息规范

使用 [Conventional Commits](https://www.conventionalcommits.org/) 规范：

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

### 类型 (type)

- `feat`: 新功能
- `fix`: 修复 bug
- `docs`: 文档更新
- `style`: 代码格式化（不影响功能）
- `refactor`: 代码重构
- `test`: 添加或修改测试
- `chore`: 构建过程或辅助工具的变动

### 示例

```bash
feat: add file type filtering in file list
fix: resolve upload progress bar not updating
docs: update API documentation
style: format code with prettier
refactor: extract file validation logic
test: add unit tests for file upload
chore: update dependencies
```

## 🧪 测试

### 运行测试

```bash
# 运行所有测试
npm test

# 运行特定测试文件
npm test -- --testPathPattern=upload

# 运行测试并生成覆盖率报告
npm run test:coverage
```

### 编写测试

- 为新功能编写单元测试
- 为 API 路由编写集成测试
- 使用描述性的测试名称

```typescript
// 示例测试
describe('File Upload API', () => {
  it('should upload file successfully with valid data', async () => {
    // 测试实现
  })

  it('should return 400 when file size exceeds limit', async () => {
    // 测试实现
  })

  it('should return 401 when user is not authenticated', async () => {
    // 测试实现
  })
})
```

## 📚 文档

### 代码注释

- 为复杂的业务逻辑添加注释
- 使用 JSDoc 格式注释函数

```typescript
/**
 * 根据文件类型获取 MIME 类型筛选条件
 * @param fileType 文件类型 (images, documents, videos, audio, others)
 * @returns Prisma 查询条件对象
 */
function getWhereCondition(fileType: string) {
  // 实现
}
```

### README 更新

如果您的更改影响了：
- 安装步骤
- 配置选项
- API 接口
- 使用方法

请相应更新 README.md 文件。

## 🔍 代码审查

### Pull Request 检查清单

在提交 PR 之前，请确保：

- [ ] 代码通过 ESLint 检查
- [ ] TypeScript 类型检查通过
- [ ] 所有测试通过
- [ ] 代码已经过自测
- [ ] 添加了必要的文档
- [ ] 提交信息符合规范
- [ ] PR 描述清晰

### PR 模板

```markdown
## 变更类型
- [ ] Bug 修复
- [ ] 新功能
- [ ] 文档更新
- [ ] 代码重构
- [ ] 性能优化
- [ ] 其他

## 变更描述
简要描述您的更改...

## 测试
描述您如何测试这些更改...

## 截图（如适用）
添加截图来展示您的更改...

## 检查清单
- [ ] 我的代码遵循项目的代码规范
- [ ] 我已经进行了自我审查
- [ ] 我已经添加了必要的注释
- [ ] 我已经更新了相关文档
- [ ] 我的更改没有产生新的警告
- [ ] 我已经添加了测试来证明我的修复有效或新功能正常工作
- [ ] 新的和现有的单元测试都通过了
```

## 🏷️ 发布流程

### 版本号规范

使用 [Semantic Versioning](https://semver.org/)：

- `MAJOR.MINOR.PATCH`
- `MAJOR`: 不兼容的 API 更改
- `MINOR`: 向后兼容的功能添加
- `PATCH`: 向后兼容的 bug 修复

### 发布步骤

1. 更新版本号
2. 更新 CHANGELOG.md
3. 创建 Git 标签
4. 推送到 GitHub
5. 创建 GitHub Release

## 🎯 优先级和路线图

### 当前优先级

1. **核心功能稳定性**
   - 文件上传和管理
   - 用户认证
   - 数据安全

2. **用户体验改进**
   - 响应式设计优化
   - 加载性能提升
   - 错误处理改进

3. **新功能开发**
   - 文件预览
   - 批量操作
   - 高级搜索

### 贡献建议

- 🐛 **Bug 修复**: 总是欢迎
- 📝 **文档改进**: 非常需要
- 🎨 **UI/UX 改进**: 欢迎设计建议
- ⚡ **性能优化**: 欢迎优化建议
- 🔧 **工具改进**: 欢迎开发工具改进

## 💬 社区

### 获取帮助

- 📖 查看 [文档](README.md)
- 🐛 搜索 [Issues](https://github.com/Irnxy69/Solo/issues)
- 💬 参与 [Discussions](https://github.com/Irnxy69/Solo/discussions)

### 行为准则

我们致力于为每个人提供友好、安全和欢迎的环境。请：

- 使用友好和包容的语言
- 尊重不同的观点和经验
- 优雅地接受建设性批评
- 关注对社区最有利的事情
- 对其他社区成员表现出同理心

## 🙏 致谢

感谢所有为 Solo 项目做出贡献的开发者！您的贡献让这个项目变得更好。

---

如果您有任何问题或建议，请随时通过 [Issues](https://github.com/Irnxy69/Solo/issues) 或 [Discussions](https://github.com/Irnxy69/Solo/discussions) 与我们联系。