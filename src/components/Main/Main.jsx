import React, { Suspense, lazy, useContext } from "react";
import "./Main.css";
import { assets } from "../../assets/assets";
import { Context } from "../../context/Context";
import { Virtuoso } from "react-virtuoso";
import useChatScroll from "../../hooks/useChatScroll";

// 重型 Markdown 解析组件改为按需加载，避免阻塞首屏执行
const MarkdownRenderer = lazy(() => import("../MarkdownRenderer/MarkdownRenderer"));

const Main = () => {
  const {
    onSent, // 发送消息
    recentPrompt,
    showResult,
    loading,
    resultData,
    setInput, // 设置输入
    input,
    handleKeyPress, // 处理键盘按下事件 
    openVoiceSearch, // 打开语音搜索
    voiceSearch, // 语音搜索
    recordingAnimation, // 录音动画
    messages,
    isGenerating, // 是否生成中
    abortGeneration, // 中断生成
    updateSessionMessages // 更新会话消息
  } = useContext(Context);
  const { chatContainerRef, handleScroll } = useChatScroll([messages]);

  const handleInputChange = (e) => {
    const value = e.target.value;
    setInput(value);
    updateSessionMessages(messages, { input: value });
  };

  const renderMessageBody = (message) => {
    if (message.status === "generating" && !message.content) {
      return (
        <div className="loader">
          <hr />
          <hr />
          <hr />
        </div>
      );
    }

    if (message.role === "assistant" && message.status === "generating") {
      // 生成中优先展示纯文本，减少每个 chunk 的 markdown 解析开销
      return <p className="streaming-text">{message.content}</p>;
    }

    return (
      <div className="markdown-content">
        {/* 懒加载未完成时，使用纯文本兜底，避免消息区域空白 */}
        <Suspense fallback={<p className="streaming-text">{message.content}</p>}>
          <MarkdownRenderer content={message.content} />
        </Suspense>
      </div>
    );
  };

  return (
    <div className="main">
      <div className="nav">
        <p>yuanAI</p>
        <img src={assets.user_icon} alt="" />
      </div>
      <div className="main-container">
        {!showResult ? ( // 如果不需要显示结果，则显示问候语和卡片
          <>
            <div className="greet">
              <p>
                <span>hello, yuan</span>
              </p>
              <p>How can I help you?</p>
            </div>
            <div className="cards"> 
              <div className="card" onClick={() => onSent("建议一些即将自驾游时可以去的美丽景点")}>
                <p>建议一些即将自驾游时可以去的美丽景点</p>
                <img src={assets.compass_icon} alt="" />
              </div>
              <div className="card" onClick={() => onSent("简要总结一下\"城市规划\"这个概念")}>
                <p>简要总结一下"城市规划"这个概念</p>
                <img src={assets.bulb_icon} alt="" />
              </div>
              <div className="card" onClick={() => onSent("为我们的团队拓展活动集思广益")}>
                <p>为我们的团队拓展活动集思广益</p>
                <img src={assets.message_icon} alt="" />
              </div>
              <div className="card" onClick={() => onSent("提升以下代码的可读性")}>
                <p>提升以下代码的可读性</p>
                <img src={assets.code_icon} alt="" />
              </div>
            </div>
          </>
        ) : (
          <div className="result">
            <Virtuoso
              className="chat-messages"
              style={{ height: "100%" }}
              totalCount={messages.length}
              followOutput={(isAtBottom) => (isAtBottom ? "smooth" : false)}
              atBottomStateChange={(isAtBottom) => handleScroll(null, isAtBottom)}
              scrollerRef={(ref) => {
                chatContainerRef.current = ref;
              }}
              itemContent={(index) => {
                const message = messages[index];
                return (
                  <div className="virtual-message-row">
                    <div
                      className={`message-item ${message.role === 'assistant' ? 'ai-message' : 'user-message'}`}
                    >
                      <img 
                        src={message.role === 'assistant' ? assets.gemini_icon : assets.user_icon} 
                        alt="" 
                        className="message-avatar"
                      />
                      <div className="message-content">
                        {renderMessageBody(message)}
                        {message.status === 'aborted' && (
                          <span className="message-status">已中断</span>
                        )}
                        {message.status === 'failed' && (
                          <span className="message-status error">生成失败</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }}
            />
          </div>
        )}

        <div className="main-bottom">
          <div className="search-box">
            <input
              onChange={handleInputChange}
              value={input}
              type="text"
              onKeyDown={handleKeyPress}
              placeholder="在这里输入提示"
            />
            <div>
              <img src={assets.gallery_icon} alt="" />
              <img
                src={assets.mic_icon}
                alt="麦克风图标"
                onClick={openVoiceSearch}
                className={`mic-icon ${voiceSearch ? "active" : ""} ${
                  recordingAnimation ? "recording" : ""
                }`}
              />
              {isGenerating ? (
                <img 
                  src={assets.send_icon} 
                  alt="" 
                  onClick={abortGeneration}
                  className="stop-icon"
                  title="停止生成"
                />
              ) : input ? (
                <img onClick={() => onSent()} src={assets.send_icon} alt="" />
              ) : null}
            </div>
          </div>
          <p className="bottom-info">
            yuanAI 可能会显示不准确的信息，请仔细检查其回复。
          </p>
        </div>
      </div>
    </div>
  );
};

export default Main;
