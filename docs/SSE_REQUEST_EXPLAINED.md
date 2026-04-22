# SSE Request Explained

这份文档回答 5 个问题：

1. 三种主流流式传输模式怎么比较：`SSE`、`WebSocket`、`轮询/长轮询`
2. 这个项目里是怎么建立 SSE 请求的
3. 这个项目里如何中断一个 SSE 请求
4. 这个项目里怎么实现 SSE 断流重连
5. 如果从 `EventSource` 角度看，上面 2/3/4 分别该怎么理解

先说结论：这个项目当前不是浏览器原生 `EventSource` 方案，而是 `fetch + ReadableStream + 手动解析 SSE`。

## 当前项目里的 SSE 是什么

这套实现不是前端直接 `new EventSource()` 去连接 SSE，而是：

1. 前端先用 `fetch` 发一个 `POST /api/chat`
2. Node 服务端再把这个请求转发到上游大模型接口，并开启 `stream: true`
3. 上游返回 `text/event-stream`
4. 服务端把上游响应直接透传给前端
5. 前端手动读取响应流，自己按 SSE 协议解析 `data:` 行

相关代码入口：

- 发送聊天请求：`src/context/Context.jsx`
- 前端读取和解析流：`src/services/streamParser.js`
- 服务端转发流：`server.js`

所以更准确地说，这个项目是“用 `fetch` 消费 SSE 响应”，而不是“用 `EventSource` 建立 SSE 连接”。

## 三种主流流式传输模式比较

### 1. SSE

工作方式：

- 基于 HTTP
- 服务端通过 `text/event-stream` 持续向客户端单向推送数据
- 客户端可以用 `EventSource` 自动处理，也可以像本项目一样用 `fetch` 手动读流

优点：

- 协议简单，和 HTTP 体系兼容好
- 服务端单向推送场景很合适，比如 AI 输出流、通知流、日志流
- 相比 WebSocket，更容易接入现有网关、代理和后端接口
- 如果使用 `EventSource`，浏览器还会帮你自动解析和自动重连

缺点：

- 天然是单向通信，客户端不能在同一条连接上随时反向发消息
- 如果用原生 `EventSource`，通常更适合 `GET`，不适合带复杂 body
- 如果不用 `EventSource`，就要像当前项目一样自己处理分片、半包和结束标记

适合场景：

- 聊天模型流式输出
- 服务端通知
- 实时日志
- 任务进度流

### 2. WebSocket

工作方式：

- 建立一条长连接
- 客户端和服务端都可以在这条连接上双向实时发送消息

优点：

- 真正双向通信
- 低延迟
- 适合频繁交互和高实时性场景
- 一条连接上可以持续收发多类消息

缺点：

- 接入和维护复杂度通常比 SSE 更高
- 心跳、断线重连、连接状态管理、消息协议都要自己设计
- 对只是“服务端持续吐 token”这种场景来说，往往有点重

适合场景：

- 在线协作
- 实时对战
- 高频双向消息
- 聊天室和实时状态同步

### 3. 轮询 / 长轮询

工作方式：

- 普通轮询：客户端每隔一段时间发一次 HTTP 请求问“有新数据吗”
- 长轮询：服务端先挂住请求，等有新数据再返回，客户端收到后立刻再发下一次请求

优点：

- 最容易理解
- 兼容性最好
- 基础设施要求低

缺点：

- 普通轮询实时性差，且浪费请求
- 长轮询虽然比普通轮询好，但仍然不如 SSE / WebSocket 自然
- 对 token-by-token 的流式输出不友好

适合场景：

- 实时性要求不高
- 只需要简单状态刷新
- 无法使用长连接能力的环境

### 对聊天场景的结论

当前项目是典型的“客户端提交消息，服务端持续返回生成结果”的场景。

这类场景里：

- 比轮询更适合用真正的流式返回
- 比 WebSocket 更适合直接复用现有 HTTP 接口
- 因为这里要带 `messages` 的 JSON body，还要支持主动中断，所以当前项目选择了 `fetch + SSE 响应流`

如果只是从“流式输出”角度看，SSE 是合适的；如果只是从“客户端实现方式”角度看，这里又不是 `EventSource`，而是手动消费 SSE。

## 这里是怎么建立 SSE 请求的

这个问题要拆成两层看：

- 请求是怎么发起的
- SSE 响应是怎么被消费的

### 1. 用户触发发送

在 `src/context/Context.jsx` 里，`onSent()` 会先把当前对话整理成 `apiMessages`，然后调用：

```js
await streamParser.fetchStream(apiMessages, onChunk, onError, onComplete);
```

这一步只是把聊天数据交给流式请求模块。

### 2. 前端建立 HTTP 请求

真正建立请求的地方在 `src/services/streamParser.js`：

```js
const response = await fetch('http://localhost:3001/api/chat', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({ messages }),
  signal: this.abortController.signal
});
```

这里的重点是：

- 用的是 `POST`
- body 里带了 `messages`
- 通过 `AbortController` 支持中断
- 请求目标不是上游模型，而是本地中转服务 `http://localhost:3001/api/chat`

### 3. 前端开始消费响应流

请求成功后，前端并没有 `await response.json()`，而是直接拿流：

```js
const reader = response.body.getReader();
```

然后循环读取：

```js
const { done, value } = await reader.read();
```

也就是说，前端把这次 HTTP 响应当成字节流来处理。

### 4. 前端手动解析 SSE

前端先用 `TextDecoder` 把字节块解码成字符串：

```js
const chunk = this.textDecoder.decode(value, { stream: true });
this.sseBuffer += chunk;
```

然后按行拆分，查找 `data: ` 前缀：

```js
if (line.startsWith('data: ')) {
  const data = line.slice(6).trim();
}
```

再继续：

- 遇到 `data: [DONE]` 就结束
- 对 `data:` 后面的 JSON 做 `JSON.parse`
- 读取 `json.choices[0].delta.content`
- 把增量文本放进 `renderBuffer`
- 再定时刷到 UI

所以这里消费的是 SSE 格式的响应，但解析动作是自己写的，不是交给 `EventSource`。

### 5. 服务端如何把 SSE 建起来

浏览器请求到 `POST /api/chat` 之后，`server.js` 会在 `handleStreamRequest()` 里继续请求上游模型：

```js
const requestBody = {
  model: 'xop3qwen1b7',
  messages,
  max_tokens: 4000,
  temperature: 0.7,
  stream: true
};
```

然后通过 `https.request` 发起到上游的请求。

当上游开始流式返回时，服务端会设置：

```js
res.setHeader('Content-Type', 'text/event-stream');
res.setHeader('Cache-Control', 'no-cache');
res.setHeader('Connection', 'keep-alive');
res.setHeader('X-Accel-Buffering', 'no');
```

接着直接透传：

```js
maasRes.pipe(res);
```

这一步的含义是：

- 服务端告诉浏览器：这次返回是 `text/event-stream`
- 上游模型返回什么流，Node 服务端就把什么流转发给前端
- 所以前端拿到的是标准 SSE 文本流

## 如何中断一个 SSE 请求

### 当前项目的做法

这个项目里，中断并不是发一个“SSE 协议内的取消指令”，而是直接中断底层 HTTP 请求。

在 `src/services/streamParser.js` 里，请求建立时绑定了：

```js
this.abortController = new AbortController();
```

并把 `signal` 传给 `fetch`：

```js
signal: this.abortController.signal
```

当用户点击停止时，`src/context/Context.jsx` 里的 `abortGeneration()` 会调用：

```js
streamParser.abort();
```

而 `streamParser.abort()` 内部执行：

```js
this.abortController.abort();
```

效果是：

- 浏览器终止这次 `fetch`
- 读取中的响应流被关闭
- `fetchStream()` 进入 `AbortError` 的收尾逻辑
- UI 层把当前消息标记成 `aborted`

所以当前项目里所谓的“中断 SSE 请求”，本质上是“中断承载 SSE 的 HTTP 请求”。

### 这件事和 SSE 协议本身的关系

SSE 协议本身没有一个标准的“cancel event”命令让客户端发给服务端来停止。

客户端通常能做的是：

- 关闭连接
- 让浏览器停止继续读这个流

至于服务端是否继续在后台执行生成任务，要看服务端自身有没有把“客户端断开”联动成“取消上游任务”。

当前项目前端这部分已经做了客户端侧中断；服务端是否同步取消上游生成，当前代码没有额外实现。

## 怎么实现 SSE 断流重连功能

### 先说当前项目现状

当前代码没有自动重连逻辑。

现在的行为更接近：

- 正常结束：收到 `[DONE]`
- 主动中断：`AbortController.abort()`
- 请求异常：走 `onError`

一旦异常断开，不会自动再次发起请求。

### 如果沿用当前 `fetch + ReadableStream` 方案

可以做一个“应用层重试”机制，大致思路是：

1. 在 `onError` 或流读取异常时判断是否允许重试
2. 记录当前会话上下文和最近一次请求参数
3. 用定时器或退避策略重新调用 `fetchStream()`
4. UI 上标识为“重连中”或“点击重试”

例如可以采用：

- 立即重试 1 次
- 再按 1s / 2s / 4s 做指数退避
- 超过最大次数后提示用户手动重试

### 但聊天流有一个关键限制

AI 聊天生成流通常不是天然可恢复流。

也就是说，断线后重新发起请求，常见结果是：

- 从头重新生成一遍
- 生成内容和上次略有不同
- 如果你简单地把新内容拼到旧内容后面，可能出现重复

所以“自动重连”要区分两层意思：

- 重新连上：前端重新发起一次请求
- 从断点继续：从上次中断的位置继续接着收

对当前项目来说，前者可以做，后者做不到，因为服务端和上游接口都没有提供事件游标、消息 ID、token offset 或补发机制。

### 当前项目最稳妥的方案

如果不改服务端协议，最稳妥的做法是：

- 把断流重连定义成“失败后提示用户重试”
- 或者做有限次数的自动重试，但默认从头重新请求
- UI 明确说明可能重新生成，不保证无重复、不保证和上次完全一致

如果要做真正可靠的断点续传，通常需要服务端配合：

- 为每个事件分配稳定 `id`
- 记录已发送位置
- 支持按事件 ID / 游标恢复
- 或者对同一次生成请求提供幂等恢复能力

没有这些能力，前端单独无法把聊天流做成严格意义上的“断点续传”。

## 以上三个问题，从 EventSource 角度答一遍

下面假设这里不是当前项目的 `fetch` 方案，而是改成浏览器原生 `EventSource`。

### 1. 从 EventSource 角度，怎么建立 SSE 请求

通常会写成：

```js
const es = new EventSource('/api/chat-stream');

es.onmessage = (event) => {
  console.log(event.data);
};

es.onerror = (error) => {
  console.error(error);
};
```

这时浏览器会：

- 自动发起一个 SSE 连接
- 自动识别 `text/event-stream`
- 自动把每条 `data:` 事件解析成 `message`

但它和当前项目有一个本质区别：

- `EventSource` 通常更适合 `GET`
- 不方便携带复杂 JSON body

所以如果聊天接口需要把 `messages` 放在请求体里，原生 `EventSource` 就没有当前 `fetch` 方案自然。

### 2. 从 EventSource 角度，怎么中断 SSE 请求

原生做法就是：

```js
es.close();
```

调用 `close()` 后：

- 当前连接会被关闭
- 浏览器停止继续接收事件
- 这个 `EventSource` 实例不再自动重连

如果后面还要继续收流，就要重新 `new EventSource(...)` 创建一个新实例。

### 3. 从 EventSource 角度，怎么做断流重连

`EventSource` 和当前项目最大的不同之一，就是浏览器原生自带自动重连。

也就是说，如果连接意外断开，浏览器通常会尝试重新建立连接。

但要注意两件事：

第一，自动重连不等于断点续传。

如果服务端只是接受重连，但没有事件 ID 和记忆能力，那么浏览器只是“重新连上了”，不代表你能从断开的地方继续。

第二，如果想做真正的断点续接，服务端要支持：

- 给每条事件带 `id: xxx`
- 浏览器重连时自动带上 `Last-Event-ID`
- 服务端根据这个 ID 继续补发后续事件

只有客户端和服务端一起支持这一套，`EventSource` 的重连才可能接近真正的“从断点恢复”。

### EventSource 视角的一句话总结

如果这里改成 `EventSource`：

- 建立连接会更省事
- 中断连接会更直接，用 `close()` 即可
- 意外断线时浏览器会尝试自动重连

但它依然不天然解决聊天场景里最麻烦的问题：复杂 `POST` 请求体，以及真正可靠的断点续传。

## 总结：当前项目为什么选 fetch，而不是 EventSource

根本原因是这个聊天接口需要“先提交一组 `messages`，再开始流式返回结果”。

当前项目这条链路天然更适合：

```js
fetch('http://localhost:3001/api/chat', {
  method: 'POST',
  body: JSON.stringify({ messages })
});
```

这样做的好处是：

- 每次请求都能带完整上下文
- body 用 JSON 表达很自然
- 可以直接用 `AbortController` 中断
- 和上游模型 `POST + stream: true` 的接口模型一致

最终可以把整个结论压缩成两句话：

- 协议层上，这个项目拿到的确实是 SSE：`Content-Type` 是 `text/event-stream`
- 客户端实现层上，这个项目没有用 `EventSource`，而是用 `fetch` 读取响应流并手动解析 SSE

## 面试 30 秒讲述版

### 1. 三种主流流式传输模式比较

30 秒版：

`SSE` 是基于 HTTP 的单向推送，适合服务端持续往前端吐数据，比如 AI 流式输出，简单、稳定，但双向能力弱。`WebSocket` 是全双工长连接，适合高频双向通信，比如协作和实时对战，但接入和维护更复杂。`轮询` 最容易实现，但实时性差、请求浪费多。像这个项目这种“前端发一次请求，服务端持续返回 token”的场景，一般 SSE 思路更合适。

### 2. 这里是怎么建立 SSE 请求的

30 秒版：

这个项目不是前端直接用 `EventSource`，而是先用 `fetch` 发一个 `POST /api/chat`，body 里带 `messages`。Node 服务端再把请求转发到上游模型接口，并开启 `stream: true`。上游返回 `text/event-stream` 后，服务端直接透传给前端。前端拿到响应后，通过 `response.body.getReader()` 读流，再手动解析每一行 `data:`。

### 3. 你如何中断一个 SSE 请求

30 秒版：

当前项目里中断 SSE，本质上不是发一个 SSE 协议内的取消命令，而是直接中断承载 SSE 的 HTTP 请求。前端在 `fetch` 时绑定了 `AbortController`，用户点击停止后调用 `abort()`，浏览器就会终止这次请求，响应流关闭，UI 再把当前消息标记成 `aborted`。所以这里的取消是 HTTP 层取消，不是 SSE 协议层取消。

### 4. 怎么实现 SSE 断流重连功能

30 秒版：

如果沿用当前 `fetch + ReadableStream` 方案，断流重连一般要自己做应用层重试，比如在 `onError` 里按退避策略重新发请求。但聊天流有个难点，重连通常只是“重新请求一次”，不等于“从断点继续”，因为服务端没有事件 ID、游标和补发机制。所以最稳妥的回答是：当前项目可以做失败重试，但做不到严格意义的断点续传，除非服务端也支持恢复协议。

### 5. 从 EventSource 角度，建立 SSE 请求

30 秒版：

如果改用 `EventSource`，建立连接会更简单，通常就是 `new EventSource('/api/chat-stream')`，浏览器会自动识别 `text/event-stream`，自动把每条 `data:` 解析成消息事件。但它更适合 `GET`，不适合像当前项目这样带复杂 JSON body 的聊天请求，所以这里没选它。

### 6. 从 EventSource 角度，怎么中断 SSE 请求

30 秒版：

`EventSource` 的中断很直接，就是调用 `close()`。调用后当前连接会关闭，浏览器停止继续接收事件，而且这个实例也不会再自动重连。如果后面还要继续收流，就重新创建一个新的 `EventSource` 实例。

### 7. 从 EventSource 角度，怎么做断流重连

30 秒版：

`EventSource` 比当前方案多一个优势，就是浏览器原生支持自动重连。但自动重连不等于断点续传，真正想从断开的地方继续，服务端必须给事件加 `id`，并支持浏览器重连时带上的 `Last-Event-ID`。如果服务端不支持这些能力，那它只能做到“重新连上”，不能保证“从断点继续”。
