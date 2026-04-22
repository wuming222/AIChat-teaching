import { createContext, useState, useEffect } from "react";
import useSessionManager from "../hooks/useSessionManager";
import useChatFlow from "../hooks/useChatFlow";

export const Context = createContext();

const ContextProvider = (props) => {
  const {
    sessions,
    currentSessionId,
    createNewSession,
    loadSession,
    deleteSession,
    updateSessionMessages,
    recentPrompt,
    setRecentPrompt,
    showResult,
    setShowResult,
    loading,
    resultData,
    setResultData,
    messages,
    setMessages,
    isGenerating,
    setIsGenerating,
    input,
    setInput,
  } = useSessionManager();
  const [voiceSearch, setVoiceSearch] = useState(false); // 是否语音搜索
  const [recognition, setRecognition] = useState(null); // 语音识别
  const [recordingAnimation, setRecordingAnimation] = useState(false); // 录音动画

  const { onSent, abortGeneration } = useChatFlow({
    messages,
    setMessages,
    isGenerating,
    setIsGenerating,
    input,
    setInput,
    setShowResult,
    setRecentPrompt,
    setResultData,
    updateSessionMessages,
  });
  
  // 初始化语音识别
  useEffect(() => {
    const recognition = new window.webkitSpeechRecognition();
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setVoiceSearch(false);
      setInput(transcript);
      onSent(transcript);
      setInput("");
      setRecordingAnimation(false);
    };

    recognition.onend = () => {
      setVoiceSearch(false);
      setRecordingAnimation(false);
    };

    setRecognition(recognition);
  }, []);

  // 打开语音搜索
  const openVoiceSearch = () => {
    if (!voiceSearch) {
      recognition.start();
      setVoiceSearch(true);
      setRecordingAnimation(true);
    }
  };

  // 处理键盘按下事件
  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSent();
    }
  };

  const contextValue = {
    sessions,
    currentSessionId,
    createNewSession,
    loadSession,
    deleteSession,
    onSent,
    setRecentPrompt,
    recentPrompt,
    showResult,
    loading,
    resultData,
    input,
    setInput,
    handleKeyPress,
    voiceSearch,
    openVoiceSearch,
    recordingAnimation,
    setRecordingAnimation,
    messages,
    isGenerating,
    abortGeneration,
    updateSessionMessages
  };

  return (
    <Context.Provider value={contextValue}>
      {props.children}
    </Context.Provider>
  );
};

export default ContextProvider;