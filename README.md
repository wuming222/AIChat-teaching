# AIChat Teaching

一个基于 React + Vite 的流式 AI 对话教学项目，包含前端聊天界面、会话管理、SSE 流式解析，以及本地 Node 服务端中转。

## 功能特性

- 多会话管理（新建、切换、删除）
- 会话持久化（`localStorage`）
- 流式输出（SSE）
- 支持中断生成
- Markdown 渲染与代码高亮
- 语音输入（Web Speech API）
- 虚拟列表渲染（`react-virtuoso`）

## 技术栈

- 前端：React 18、Vite、Context API、自定义 Hooks
- 渲染：`react-markdown`、`remark-gfm`、`rehype-highlight`
- 后端：Node.js（`http` + `https`）
- 模型接口：Moonshot（Kimi）Chat Completions 流式接口

## 项目结构

```text
.
├─src/
│  ├─components/              # UI 组件（Main / SideBar / MarkdownRenderer）
│  ├─context/                 # Context Provider 统一出口
│  ├─hooks/                   # useSessionManager / useChatFlow / useChatScroll 等
│  ├─services/                # streamParser（SSE 解析与缓冲刷新）
│  └─main.jsx                 # 前端入口
├─server.js                   # 本地 API 中转服务（/api/chat）
├─PROJECT_QUICK_MASTER.md     # 项目快速掌握文档
└─docs/                       # 主题文档
```

## 环境要求

- Node.js 18+（推荐）
- npm 9+

## 安装依赖

```bash
npm install
```

## 环境变量

在项目根目录创建 `.env`（示例）：

```env
MOONSHOT_API_KEY=your_api_key_here
KIMI_MODEL=kimi-k2.6
PORT=3001
```

说明：
- `MOONSHOT_API_KEY`：必须配置，否则后端无法调用模型。
- `KIMI_MODEL`：可选，默认 `kimi-k2.6`。
- `PORT`：可选，默认 `3001`。

## 启动项目

需要同时启动前后端（建议两个终端）：

1. 启动后端中转服务

```bash
npm run server
```

2. 启动前端开发服务

```bash
npm run dev
```

3. 浏览器访问 Vite 输出的本地地址（通常是 `http://localhost:5173`）

## 常用脚本

- `npm run dev`：启动前端开发环境
- `npm run server`：启动后端中转服务
- `npm run build`：打包前端
- `npm run preview`：预览打包产物
- `npm run lint`：运行 ESLint

## 架构简述

1. 用户输入在 `Main` 中触发 `onSent`。
2. `useChatFlow` 写入用户消息和 assistant 占位消息。
3. 前端调用 `streamParser.fetchStream` 请求本地 `/api/chat`。
4. `server.js` 转发请求到 Moonshot，并将 SSE 回传前端。
5. `streamParser` 使用 `ReadableStream + TextDecoder` 解析增量内容并平滑刷新到 UI。

## 安全提示

- API Key 仅保存在服务端环境变量，不要写入前端代码。
- 当前启用了 `rehype-raw`（允许渲染原始 HTML）。若输入源不可信，请配合 HTML sanitize 策略，降低 XSS 风险。

## 相关文档

- `PROJECT_QUICK_MASTER.md`
- `docs/MARKDOWN_RENDERING.md`
- `docs/SSE_REQUEST_EXPLAINED.md`

## License

本仓库包含 `LICENSE` 文件，默认按仓库内声明执行。
