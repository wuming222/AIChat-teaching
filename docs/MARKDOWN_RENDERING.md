# Markdown 渲染说明

本文说明项目中消息 Markdown 的渲染链路、样式策略、代码高亮机制，以及可维护性与安全注意事项。

## 1. 当前实现位置

- 渲染组件：`src/components/MarkdownRenderer/MarkdownRenderer.jsx`
- 样式定义：`src/components/Main/Main.css` 中 `.markdown-content` 相关规则
- 消息接入点：`src/components/Main/Main.jsx` 中 `message.content` 渲染时调用 `<MarkdownRenderer content={message.content} />`

## 2. 渲染链路（从文本到 DOM）

当前链路基于 `react-markdown`：

1. 业务层把 assistant 的文本内容传入 `MarkdownRenderer` 的 `content`。
2. `ReactMarkdown` 解析 Markdown 抽象语法树（MDAST/HAST）。
3. `remark-gfm` 扩展 GFM 语法支持（表格、任务列表、删除线等）。
4. `rehype-raw` 允许 Markdown 中内联 HTML 参与解析。
5. `rehype-highlight` 对代码块做语法高亮。
6. 通过 `components` 对 `code`、`pre` 节点进行定制渲染。

## 3. 代码块渲染策略

### 3.1 `code` 节点处理

`MarkdownRenderer` 中对 `code` 做了区分：

- 行内代码（`inline`）：按普通 `<code>` 渲染，继承样式。
- 代码块：提取 `className` 中的 `language-xxx`，再补充 `hljs language-${language}` 类名，交给 `highlight.js` 样式生效。

### 3.2 `pre` 节点处理

`pre` 节点被包装成：

- `<div className="code-block">{children}</div>`

这样做的价值是把“代码块容器行为”与默认 `pre` 解耦，后续可在 `.code-block` 上叠加复制按钮、折叠、语言标签等增强能力。

## 4. 样式组织方式

Markdown 样式集中在 `.message-content .markdown-content` 作用域内，避免污染全局：

- 标题（`h1~h6`）层级与间距
- 列表（`ul/ol/li`）缩进与嵌套
- 引用（`blockquote`）
- 行内代码与代码块（`code/pre/.code-block`）
- 表格（`table/th/td`）
- 链接、分割线、图片、强调标签

这套策略的优点是：消息气泡组件可以稳定消费 Markdown，而不影响其他页面区域。

## 5. 为什么这样设计

- **可扩展**：`ReactMarkdown + 插件` 便于逐步增强语法能力。
- **可控**：通过 `components` 对关键节点（如 `code/pre`）精细化改造。
- **可维护**：样式集中到 `.markdown-content`，维护边界清晰。

## 6. 风险与注意事项

当前启用了 `rehype-raw`，意味着会解析用户内容中的原始 HTML。若数据源不可信，存在 XSS 风险。

建议：

- 可信场景可保留 `rehype-raw`；
- 不可信输入建议移除 `rehype-raw`，或增加白名单消毒流程（如引入 HTML sanitize 策略）。

## 7. 流式输出下的 Markdown 稳定性

### 7.1 问题本质

在流式对话场景中存在一个天然矛盾：

- LLM 按 token 增量输出文本；
- Markdown 语法依赖结构闭合后才能稳定解析。

因此，渲染过程会频繁遇到“中间态”内容（半截语法）：

- 表格还没输出完整分隔行；
- 列表层级尚未闭合；
- 代码块围栏尚未闭合。

### 7.2 项目中的推荐策略

本项目采用“分段缓冲 + 字符串级 append”的方式处理流式内容：

1. `streamParser` 先将 SSE 增量文本写入 `renderBuffer`；
2. 定时从 `renderBuffer` 切出小块并调用 `onChunk`；
3. 上层状态以字符串拼接方式更新消息内容（`prev + chunk`）；
4. `MarkdownRenderer` 每次都基于“当前完整字符串”重新解析渲染。

这套策略的核心思想是：

- 不在业务层做 Markdown AST 的增量合并；
- 让 React 与 `react-markdown` 负责重算与最小化 DOM 更新。

### 7.3 为什么不做 AST diff

“AST diff”指的是把旧文本和新文本都解析为语法树，再比较节点差异并做定向更新。该方案在流式 Markdown 中维护成本很高：

- token 边界不稳定，语法树会在短时间内频繁重塑；
- 表格、列表、代码块等结构在未闭合前不具备稳定节点边界；
- 手工维护 AST 合并逻辑复杂，容易引入边界 bug。

相比之下，字符串级 append 方案实现简单、鲁棒性更高，更适合聊天产品的实时渲染场景。

## 8. 可选优化方向

- 增加代码块“复制”按钮与语言标签。
- 对长代码块增加折叠/展开。
- 对大文本开启虚拟化或分段渲染（当前项目已在消息列表使用虚拟滚动，可继续配合优化）。
- 为表格增加横向滚动容器，提升移动端可读性。

## 9. 快速排查清单

当出现“Markdown 显示异常”时，建议按顺序检查：

1. `content` 是否为字符串，是否包含未闭合的 Markdown 语法。
2. `MarkdownRenderer` 是否仍注入了 `remarkGfm` 与 `rehypeHighlight`。
3. 代码块是否带 `language-xxx` 类名。
4. `Main.css` 中 `.markdown-content` 样式是否被覆盖。
5. 若涉及 HTML 片段，确认 `rehype-raw` 是否符合当前安全策略。
