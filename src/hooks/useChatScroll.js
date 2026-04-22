import { useCallback, useEffect, useRef } from "react";

const useChatScroll = (deps = []) => {
  const chatContainerRef = useRef(null);
  const isUserScrollingRef = useRef(false);
  const scrollTimeoutRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    if (chatContainerRef.current && !isUserScrollingRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, []);

  const handleScroll = useCallback((scrollElement = null, atBottomState = null) => {
    if (typeof atBottomState === "boolean") {
      isUserScrollingRef.current = !atBottomState;
      return;
    }

    const target = scrollElement || chatContainerRef.current;
    if (!target) return;

    const { scrollTop, scrollHeight, clientHeight } = target;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 100;
    isUserScrollingRef.current = !isAtBottom;

    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }

    scrollTimeoutRef.current = setTimeout(() => {
      isUserScrollingRef.current = false;
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, deps);

  return {
    chatContainerRef,
    handleScroll,
    scrollToBottom,
  };
};

export default useChatScroll;
