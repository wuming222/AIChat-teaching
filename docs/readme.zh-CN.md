# react-markdown（中文说明）

[![Build][badge-build-image]][badge-build-url]
[![Coverage][badge-coverage-image]][badge-coverage-url]
[![Downloads][badge-downloads-image]][badge-downloads-url]
[![Size][badge-size-image]][badge-size-url]

用于渲染 Markdown 的 React 组件。

> 说明：本文为 `docs/readme.md` 的中文翻译版，示例代码与参考链接尽量保持与原文一致，便于对照与复制使用。

## 功能亮点

* [x] **默认安全**
  （不依赖 `dangerouslySetInnerHTML`，默认避免 XSS 风险）
* [x] **组件可替换**
  （可传入自定义组件替代默认标签，例如将 `## hi` 的 `<h2>` 换成自定义组件）
* [x] **插件生态**
  （可按需选择 remark / rehype 插件）
* [x] **语法兼容**
  （默认 100% 兼容 CommonMark，配合插件可 100% 兼容 GFM）

## 目录

* [这是什么？](#这是什么)
* [什么时候应该使用？](#什么时候应该使用)
* [安装](#安装)
* [使用](#使用)
* [API](#api)
  * [`Markdown`](#markdown)
  * [`MarkdownAsync`](#markdownasync)
  * [`MarkdownHooks`](#markdownhooks)
  * [`defaultUrlTransform(url)`](#defaulturltransformurl)
  * [`AllowElement`](#allowelement)
  * [`Components`](#components)
  * [`ExtraProps`](#extraprops)
  * [`HooksOptions`](#hooksoptions)
  * [`Options`](#options)
  * [`UrlTransform`](#urltransform)
* [示例](#示例)
  * [使用插件](#使用插件)
  * [使用带参数的插件](#使用带参数的插件)
  * [使用自定义组件（语法高亮）](#使用自定义组件语法高亮)
  * [同时使用 remark 与 rehype 插件（数学公式）](#同时使用-remark-与-rehype-插件数学公式)
* [插件](#插件)
* [语法](#语法)
* [兼容性](#兼容性)
* [架构](#架构)
* [附录 A：Markdown 中的 HTML](#附录-a-markdown-中的-html)
* [附录 B：组件](#附录-b组件)
* [附录 C：Markdown（及 JSX）中的换行](#附录-cmarkdown及-jsx中的换行)
* [安全](#安全)
* [相关项目](#相关项目)
* [贡献](#贡献)
* [许可证](#许可证)

## 这是什么？

这是一个 [React][] 组件，接收一段 Markdown 字符串并将其安全地渲染为 React 元素。

你可以：

* 通过插件改变 Markdown 的转换方式
* 通过 `components` 参数将默认 HTML 标签替换为你自己的 React 组件

补充资料：

* 学 Markdown：参见 [commonmark-help][commonmark-help]
* 在线体验 `react-markdown`：参见 [github-io-react-markdown][github-io-react-markdown]

## 什么时候应该使用？

React 中处理 Markdown 的方式很多，为什么选它？

主要原因通常有三点：

1. 许多方案依赖 `dangerouslySetInnerHTML`
2. 某些方案对 Markdown 处理存在语法或边界问题
3. 一些方案不支持将标签灵活替换成组件

`react-markdown` 会基于语法树构建虚拟 DOM，React 只更新变化的部分。
它底层使用 [unified][github-unified] 体系：Markdown 处理用 [remark][github-remark]，HTML 处理用 [rehype][github-rehype]，并可借助大量插件完成内容转换。

这个库的设计重点是让初学者也能在 React 中安全使用 Markdown。

如果你已经熟悉 unified，也可以考虑：

* [`react-remark`][github-react-remark]（现代 hooks 风格）
* [`rehype-react`][github-rehype-react]（手动装配链路）

如果你希望在 Markdown 文件中直接写 JavaScript / JSX，请使用 [MDX][github-mdx]。

## 安装

该包是 [ESM-only][esm]。

Node.js（16+）中用 [npm][npm-install] 安装：

```sh
npm install react-markdown
```

Deno（使用 [`esm.sh`][esmsh]）：

```js
import Markdown from 'https://esm.sh/react-markdown@10'
```

浏览器（使用 [`esm.sh`][esmsh]）：

```html
<script type="module">
  import Markdown from 'https://esm.sh/react-markdown@10?bundle'
</script>
```

## 使用

基础示例：

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown'

const markdown = '# Hi, *Pluto*!'

createRoot(document.body).render(<Markdown>{markdown}</Markdown>)
```

等价 JSX：

```js
<h1>
  Hi, <em>Pluto</em>!
</h1>
```

插件示例（`remark-gfm`，支持脚注、删除线、表格、任务列表、自动链接等）：

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const markdown = `Just a link: www.nasa.gov.`

createRoot(document.body).render(
  <Markdown remarkPlugins={[remarkGfm]}>{markdown}</Markdown>
)
```

## API

该包导出：

* [`MarkdownAsync`][api-markdown-async]
* [`MarkdownHooks`][api-markdown-hooks]
* [`defaultUrlTransform`][api-default-url-transform]

默认导出为 [`Markdown`][api-markdown]。

还导出 TypeScript 类型：

* [`AllowElement`][api-allow-element]
* [`Components`][api-components]
* [`ExtraProps`][api-extra-props]
* [`HooksOptions`][api-hooks-options]
* [`Options`][api-options]
* [`UrlTransform`][api-url-transform]

### `Markdown`

用于渲染 Markdown 的同步组件。

如果你使用异步插件，请改用 [`MarkdownAsync`][api-markdown-async] 或 [`MarkdownHooks`][api-markdown-hooks]。

**参数**

* `options`（[`Options`][api-options]）— 组件 props

**返回值**

* React 元素（`ReactElement`）

### `MarkdownAsync`

通过 async/await 支持异步插件的 Markdown 组件。

服务端支持返回 Promise 的组件；客户端异步支持请用 [`MarkdownHooks`][api-markdown-hooks]。

**参数**

* `options`（[`Options`][api-options]）— 组件 props

**返回值**

* Promise 包裹的 React 元素（`Promise<ReactElement>`）

### `MarkdownHooks`

通过 hooks 支持异步插件的 Markdown 组件。

内部使用 `useEffect` 与 `useState`。该方式运行在客户端，不会立即渲染最终内容。服务端异步支持见 [`MarkdownAsync`][api-markdown-async]。

**参数**

* `options`（[`Options`][api-options]）— 组件 props

**返回值**

* React 节点（`ReactNode`）

### `defaultUrlTransform(url)`

将 URL 转换为安全形式。

遵循 GitHub 的常见策略：允许 `http`、`https`、`irc`、`ircs`、`mailto`、`xmpp`，以及相对当前协议的 URL（如 `/something`）。

**参数**

* `url`（`string`）— 输入 URL

**返回值**

* 安全 URL（`string`）

### `AllowElement`

用于过滤元素（TypeScript 类型）。

**参数**

* `node`（[`Element` from `hast`][github-hast-element]）— 待检查元素
* `index`（`number | undefined`）— 元素在父节点中的索引
* `parent`（[`Node` from `hast`][github-hast-nodes]）— 父节点

**返回值**

* 是否允许该元素（`boolean`，可选）

### `Components`

标签名到组件的映射（TypeScript 类型）。

```ts
import type {ExtraProps} from 'react-markdown'
import type {ComponentProps, ElementType} from 'react'

type Components = {
  [Key in Extract<ElementType, string>]?: ElementType<ComponentProps<Key> & ExtraProps>
}
```

### `ExtraProps`

传给组件的额外字段（TypeScript 类型）。

**字段**

* `node`（[`Element` from `hast`][github-hast-element]，可选）— 原始节点

### `HooksOptions`

`MarkdownHooks` 的配置类型（TypeScript）。在 `Options` 的基础上新增了 `fallback`。

**字段**

* `fallback`（`ReactNode`，可选）— Markdown 处理过程中显示的占位内容

### `Options`

核心配置（TypeScript 类型）。

**字段（中文说明）**

* `allowElement`：自定义元素过滤函数；`allowedElements` / `disallowedElements` 会先执行
* `allowedElements`：允许的标签名列表（默认全部），不能与 `disallowedElements` 同时使用
* `children`：Markdown 字符串
* `components`：标签到组件的映射
* `disallowedElements`：不允许的标签名列表（默认空数组），不能与 `allowedElements` 同时使用
* `rehypePlugins`：rehype 插件列表
* `remarkPlugins`：remark 插件列表
* `remarkRehypeOptions`：传给 `remark-rehype` 的参数
* `skipHtml`：是否完全忽略 Markdown 中的 HTML（默认 `false`）
* `unwrapDisallowed`：是否保留被禁用标签的子内容（默认 `false`）
* `urlTransform`：URL 转换函数（默认 `defaultUrlTransform`）

### `UrlTransform`

URL 转换函数类型（TypeScript）。

**参数**

* `url`（`string`）— URL
* `key`（`string`，如 `'href'`）— 属性名
* `node`（[`Element` from `hast`][github-hast-element]）— 对应节点

**返回值**

* 转换后的 URL（`string`，可选）

## 示例

### 使用插件

这个例子展示如何使用 remark 插件（`remark-gfm`）：

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const markdown = `A paragraph with *emphasis* and **strong importance**.

> A block quote with ~strikethrough~ and a URL: https://reactjs.org.

* Lists
* [ ] todo
* [x] done

A table:

| a | b |
| - | - |
`

createRoot(document.body).render(
  <Markdown remarkPlugins={[remarkGfm]}>{markdown}</Markdown>
)
```

### 使用带参数的插件

传插件参数时，用 `[plugin, options]` 的形式：

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const markdown = 'This ~is not~ strikethrough, but ~~this is~~!'

createRoot(document.body).render(
  <Markdown remarkPlugins={[[remarkGfm, {singleTilde: false}]]}>
    {markdown}
  </Markdown>
)
```

### 使用自定义组件（语法高亮）

通过覆盖 `code` 渲染逻辑来接入 `react-syntax-highlighter`：

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown'
import {Prism as SyntaxHighlighter} from 'react-syntax-highlighter'
import {dark} from 'react-syntax-highlighter/dist/esm/styles/prism'

const markdown = `Here is some JavaScript code:

~~~js
console.log('It works!')
~~~
`

createRoot(document.body).render(
  <Markdown
    children={markdown}
    components={{
      code(props) {
        const {children, className, node, ...rest} = props
        const match = /language-(\w+)/.exec(className || '')
        return match ? (
          <SyntaxHighlighter
            {...rest}
            PreTag="div"
            children={String(children).replace(/\n$/, '')}
            language={match[1]}
            style={dark}
          />
        ) : (
          <code {...rest} className={className}>
            {children}
          </code>
        )
      }
    }}
  />
)
```

### 同时使用 remark 与 rehype 插件（数学公式）

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import remarkMath from 'remark-math'
import 'katex/dist/katex.min.css'

const markdown = `The lift coefficient ($C_L$) is a dimensionless coefficient.`

createRoot(document.body).render(
  <Markdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
    {markdown}
  </Markdown>
)
```

## 插件

推荐找插件的三种方式：

* [`awesome-remark`][github-awesome-remark] 与 [`awesome-rehype`][github-awesome-rehype]
* [remark 插件列表][github-remark-plugins] 与 [rehype 插件列表][github-rehype-plugins]
* GitHub topics：[`remark-plugin`][github-topic-remark-plugin]、[`rehype-plugin`][github-topic-rehype-plugin]

## 语法

`react-markdown` 默认遵循 CommonMark。
若需要语法扩展，可通过插件实现。

底层解析使用 [`micromark`][github-micromark]，更多语法细节可参考其文档。

## 兼容性

unified 生态项目通常兼容当前维护中的 Node.js 版本。

以当前主线 `react-markdown@10` 为例，目标兼容 Node.js 16。

浏览器方面，现代浏览器均可用（基本可理解为不含 IE 11）。

## 架构

核心处理链路：

1. 解析 Markdown 为 `mdast`
2. 通过 remark 插件处理
3. 转换为 `hast`
4. 通过 rehype 插件处理
5. 渲染为 React 元素

## 附录 A：Markdown 中的 HTML

出于安全考虑，`react-markdown` 默认会转义（或在 `skipHtml` 下忽略）HTML。

若你处在可信环境（可完全信任 Markdown 源），并能接受额外体积，可使用 [`rehype-raw`][github-rehype-raw] 支持原始 HTML：

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown'
import rehypeRaw from 'rehype-raw'

const markdown = `<div class="note">

Some *emphasis* and <strong>strong</strong>!

</div>`

createRoot(document.body).render(
  <Markdown rehypePlugins={[rehypeRaw]}>{markdown}</Markdown>
)
```

> 注意：Markdown 中 HTML 仍受 CommonMark 的 HTML 规则约束。块级 HTML 与其中 Markdown 混用时，要注意空行。

## 附录 B：组件

你可以把 Markdown 产出的标签映射为自定义组件：

```js
<Markdown
  components={{
    h1: 'h2',
    em(props) {
      const {node, ...rest} = props
      return <i style={{color: 'red'}} {...rest} />
    }
  }}
/>
```

常见可映射标签包括：`a`、`blockquote`、`br`、`code`、`em`、`h1`-`h6`、`hr`、`img`、`li`、`ol`、`p`、`pre`、`strong`、`ul`。

配合 `remark-gfm` 还可使用：`del`、`input`、`table`、`tbody`、`td`、`th`、`thead`、`tr`。

## 附录 C：Markdown（及 JSX）中的换行

推荐做法：把 Markdown 放在变量中，并以表达式子节点传入：

```js
const markdown = `
# This is perfect!
`
const result = <Markdown>{markdown}</Markdown>
```

不要直接在 JSX 中缩进书写 Markdown，否则 JSX 空白折叠会破坏换行语义。

## 安全

`react-markdown` 默认是安全的。

但以下行为可能带来 XSS 或其他风险：

* 把 `urlTransform` 改成不安全策略
* 使用不可信的 `remarkPlugins` / `rehypePlugins` / `components`

若需更严格安全控制，建议使用 [`rehype-sanitize`][github-rehype-sanitize] 自定义白名单 schema。

## 相关项目

* [`MDX`][github-mdx] — 在 Markdown 中写 JSX
* [`remark-gfm`][github-remark-gfm] — GitHub 风格 Markdown 扩展
* [`react-remark`][github-react-remark] — hooks 风格替代方案
* [`rehype-react`][github-rehype-react] — 将 HTML 转为 React 元素

## 贡献

参与方式见 [`contributing.md`][health-contributing]（位于 [`remarkjs/.github`][health]）。
帮助与支持见 [`support.md`][health-support]。

本项目遵循 [行为准则][health-coc]。

## 许可证

[MIT][file-license] © [Espen Hovlandsdal][author]

[api-allow-element]: #allowelement
[api-components]: #components
[api-default-url-transform]: #defaulturltransformurl
[api-extra-props]: #extraprops
[api-hooks-options]: #hooksoptions
[api-markdown]: #markdown
[api-markdown-async]: #markdownasync
[api-markdown-hooks]: #markdownhooks
[api-options]: #options
[api-url-transform]: #urltransform
[author]: https://espen.codes/
[badge-build-image]: https://github.com/remarkjs/react-markdown/workflows/main/badge.svg
[badge-build-url]: https://github.com/remarkjs/react-markdown/actions
[badge-coverage-image]: https://img.shields.io/codecov/c/github/remarkjs/react-markdown.svg
[badge-coverage-url]: https://codecov.io/github/remarkjs/react-markdown
[badge-downloads-image]: https://img.shields.io/npm/dm/react-markdown.svg
[badge-downloads-url]: https://www.npmjs.com/package/react-markdown
[badge-size-image]: https://img.shields.io/bundlejs/size/react-markdown
[badge-size-url]: https://bundlejs.com/?q=react-markdown
[commonmark-help]: https://commonmark.org/help/
[commonmark-html]: https://spec.commonmark.org/0.31.2/#html-blocks
[esm]: https://gist.github.com/sindresorhus/a39789f98801d908bbc7ff3ecc99d99c
[esmsh]: https://esm.sh
[file-license]: license
[github-awesome-rehype]: https://github.com/rehypejs/awesome-rehype
[github-awesome-remark]: https://github.com/remarkjs/awesome-remark
[github-conorhastings]: https://github.com/conorhastings
[github-hast-element]: https://github.com/syntax-tree/hast#element
[github-hast-nodes]: https://github.com/syntax-tree/hast#nodes
[github-io-react-markdown]: https://remarkjs.github.io/react-markdown/
[github-mdx]: https://github.com/mdx-js/mdx/
[github-micromark]: https://github.com/micromark/micromark
[github-react-remark]: https://github.com/remarkjs/react-remark
[github-react-syntax-highlighter]: https://github.com/react-syntax-highlighter/react-syntax-highlighter
[github-rehype]: https://github.com/rehypejs/rehype
[github-rehype-katex]: https://github.com/remarkjs/remark-math/tree/main/packages/rehype-katex
[github-rehype-plugins]: https://github.com/rehypejs/rehype/blob/main/doc/plugins.md#list-of-plugins
[github-rehype-raw]: https://github.com/rehypejs/rehype-raw
[github-rehype-react]: https://github.com/rehypejs/rehype-react
[github-rehype-sanitize]: https://github.com/rehypejs/rehype-sanitize
[github-remark]: https://github.com/remarkjs/remark
[github-remark-gfm]: https://github.com/remarkjs/remark-gfm
[github-remark-math]: https://github.com/remarkjs/remark-math
[github-remark-plugins]: https://github.com/remarkjs/remark/blob/main/doc/plugins.md#list-of-plugins
[github-remark-rehype-options]: https://github.com/remarkjs/remark-rehype#options
[github-topic-rehype-plugin]: https://github.com/topics/rehype-plugin
[github-topic-remark-plugin]: https://github.com/topics/remark-plugin
[github-unified]: https://github.com/unifiedjs/unified
[health]: https://github.com/remarkjs/.github
[health-coc]: https://github.com/remarkjs/.github/blob/main/code-of-conduct.md
[health-contributing]: https://github.com/remarkjs/.github/blob/main/contributing.md
[health-support]: https://github.com/remarkjs/.github/blob/main/support.md
[npm-install]: https://docs.npmjs.com/cli/install
[react]: http://reactjs.org
