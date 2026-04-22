import { useCallback } from "react";
import streamParser from "../services/streamParser";

const useChatFlow = ({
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
}) => {
  const onSent = useCallback(
    async (prompt) => {
      if (isGenerating) return;

      const messageText = prompt !== undefined ? prompt : input;
      if (!messageText.trim()) return;

      const userMessage = {
        id: Date.now(),
        role: "user",
        content: messageText.trim(),
        timestamp: new Date().toLocaleString(),
      };

      const newMessages = [...messages, userMessage];
      setMessages(newMessages);
      updateSessionMessages(newMessages, {
        showResult: true,
        isGenerating: true,
        input: "",
      });
      setInput("");
      setShowResult(true);
      setIsGenerating(true);
      setRecentPrompt(messageText);

      const aiMessage = {
        id: Date.now() + 1,
        role: "assistant",
        content: "",
        timestamp: new Date().toLocaleString(),
        status: "generating",
      };

      const messagesWithAI = [...newMessages, aiMessage];
      setMessages(messagesWithAI);

      try {
        const apiMessages = newMessages.map((msg) => ({
          role: msg.role,
          content: msg.content,
        }));

        let fullContent = "";

        await streamParser.fetchStream(
          apiMessages,
          (chunk) => {
            fullContent += chunk;
            const updatedMessages = messagesWithAI.map((msg) =>
              msg.id === aiMessage.id ? { ...msg, content: fullContent } : msg
            );
            setMessages(updatedMessages);
            updateSessionMessages(updatedMessages, { resultData: fullContent });
          },
          (error) => {
            console.error("Stream error:", error);
            const errorMessages = messagesWithAI.map((msg) =>
              msg.id === aiMessage.id
                ? {
                    ...msg,
                    status: "failed",
                    content: fullContent || "生成失败，请重试",
                  }
                : msg
            );
            setMessages(errorMessages);
            updateSessionMessages(errorMessages, { isGenerating: false });
            setIsGenerating(false);
          },
          () => {
            const completedMessages = messagesWithAI.map((msg) =>
              msg.id === aiMessage.id
                ? { ...msg, status: "completed", content: fullContent }
                : msg
            );
            setMessages(completedMessages);
            updateSessionMessages(completedMessages, {
              resultData: fullContent,
              isGenerating: false,
            });
            setIsGenerating(false);
            setResultData(fullContent);
          }
        );
      } catch (error) {
        console.error("Error:", error);
        const errorMessages = messagesWithAI.map((msg) =>
          msg.id === aiMessage.id
            ? { ...msg, status: "failed", content: "生成失败，请重试" }
            : msg
        );
        setMessages(errorMessages);
        updateSessionMessages(errorMessages, { isGenerating: false });
        setIsGenerating(false);
      }
    },
    [
      input,
      isGenerating,
      messages,
      setInput,
      setIsGenerating,
      setMessages,
      setRecentPrompt,
      setResultData,
      setShowResult,
      updateSessionMessages,
    ]
  );

  const abortGeneration = useCallback(() => {
    streamParser.abort();
    setIsGenerating(false);
    const updatedMessages = messages.map((msg) =>
      msg.status === "generating" ? { ...msg, status: "aborted" } : msg
    );
    setMessages(updatedMessages);
    updateSessionMessages(updatedMessages, { isGenerating: false });
  }, [messages, setIsGenerating, setMessages, updateSessionMessages]);

  return {
    onSent,
    abortGeneration,
  };
};

export default useChatFlow;
