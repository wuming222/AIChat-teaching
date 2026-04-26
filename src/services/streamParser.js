class StreamParser {
  constructor() {
    // 保存尚未解析完的 SSE 文本（可能是半行）
    this.sseBuffer = '';
    // 保存待渲染文本，用于做平滑“打字机”输出
    this.renderBuffer = '';
    // 流式解码器：避免多字节字符（如中文）跨 chunk 时乱码
    this.textDecoder = new TextDecoder('utf-8', { stream: true });
    this.abortController = null;
    this.flushInterval = null;
    this.isFlushing = false;
    this.currentOnChunk = null;
  }

  async fetchStream(messages, onChunk, onError, onComplete, onMetrics) {
    this.abortController = new AbortController();
    this.sseBuffer = '';  // 保存尚未解析完的 SSE 文本（可能是半行）
    this.renderBuffer = ''; // 保存待渲染文本，用于做平滑“打字机”输出
    this.isFlushing = false; // 是否正在刷新渲染缓冲区
    this.currentOnChunk = onChunk; // 当前的 chunk 回调函数
    const requestStartAt = performance.now();
    let firstTokenReported = false;
    
    try {
      const response = await fetch('http://localhost:3001/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ messages }),
        signal: this.abortController.signal
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body.getReader();
      
      while (true) {
        const { done, value } = await reader.read();
        
        
        if (done) {
          // 底层流关闭时，先把剩余内容全部推给 UI，再结束
          this.flushAll();
          onComplete();
          this.stopFlush();
          break;
        }

        const chunk = this.textDecoder.decode(value, { stream: true });
        this.sseBuffer += chunk;
        
        // SSE 以换行分帧；最后一段可能不完整，留到下一轮继续拼接
        const lines = this.sseBuffer.split('\n');
        this.sseBuffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            
            if (data === '[DONE]') {
              // 协议层显式结束标记
              this.flushAll();
              onComplete();
              this.stopFlush();
              return;
            }

            try {
              const json = JSON.parse(data);
              
              if (json.error) {
                this.stopFlush();
                onError(new Error(json.error));
                return;
              }

              if (json.choices && json.choices.length > 0) {
                const delta = json.choices[0].delta;
                const content = delta?.content || '';
                
                if (content) {
                  if (!firstTokenReported) {
                    firstTokenReported = true;
                    const ttftMs = Math.round(performance.now() - requestStartAt);
                    if (onMetrics) {
                      onMetrics({
                        metric: 'ttft_client_ms',
                        ttftMs,
                        timestamp: Date.now()
                      });
                    }
                  }
                  // 收到增量文本，进入渲染缓冲区
                  this.addToRenderBuffer(content);
                }
              }
            } catch (jsonError) {
              console.error('JSON parse error:', jsonError);
            }
          }
        }
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        console.log('Stream aborted');
        this.flushAll();
      } else {
        this.stopFlush();
        onError(error);
      }
    }
  }

  addToRenderBuffer(content) {
    this.renderBuffer += content;
    
    if (!this.isFlushing) {
      // 首次入队时启动定时刷新，后续复用同一个定时器
      this.startFlush();
    }
  }

  startFlush() {
    this.isFlushing = true;
    this.flushInterval = setInterval(() => {
      this.flushChunk();
    }, 50);
  }

  stopFlush() {
    this.isFlushing = false;
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
  }

  flushChunk() {
    if (this.renderBuffer.length === 0) {
      return;
    }

    // 每次最多刷固定长度，避免一次性更新过大导致 UI 抖动
    const chunkSize = Math.min(8, this.renderBuffer.length);
    const chunk = this.renderBuffer.substring(0, chunkSize);
    this.renderBuffer = this.renderBuffer.substring(chunkSize);

    if (this.currentOnChunk) {
      this.currentOnChunk(chunk);
    }
  }

  flushAll() {
    // 结束前强制清空，确保没有字符丢失
    while (this.renderBuffer.length > 0) {
      this.flushChunk();
    }
  }

  abort() {
    this.stopFlush();
    if (this.abortController) {
      // 主动中断 fetch，会在 catch 中以 AbortError 进入收尾逻辑
      this.abortController.abort();
    }
  }

  reset() {
    this.stopFlush();
    this.sseBuffer = '';
    this.renderBuffer = '';
    this.textDecoder = new TextDecoder('utf-8', { stream: true });
    this.abortController = null;
    this.isFlushing = false;
    this.currentOnChunk = null;
  }
}

export default new StreamParser();
