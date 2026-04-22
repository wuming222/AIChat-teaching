import { useState, useEffect, useCallback, useRef } from "react";
import useSessionPersistence, {
  getInitialSessionData,
} from "./useSessionPersistence";

const useSessionManager = () => {
  const initialPersistedDataRef = useRef(getInitialSessionData());
  const hasBootstrappedRef = useRef(false);

  const [sessions, setSessions] = useState(
    initialPersistedDataRef.current.sessions
  );
  const [currentSessionId, setCurrentSessionId] = useState(
    initialPersistedDataRef.current.currentSessionId
  );
  const [recentPrompt, setRecentPrompt] = useState("");
  const [showResult, setShowResult] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resultData, setResultData] = useState("");
  const [messages, setMessages] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [input, setInput] = useState("");

  const syncSessionToViewState = useCallback((session) => {
    if (!session) return;

    const sessionMessages = session.messages || [];
    setMessages(sessionMessages);
    setShowResult(
      session.showResult !== undefined
        ? session.showResult
        : sessionMessages.length > 0
    );
    setRecentPrompt(session.title || "");
    setResultData(session.resultData || "");
    setIsGenerating(session.isGenerating || false);
    setInput(session.input || "");
    setLoading(false);
  }, []);

  const createNewSession = useCallback(() => {
    const newSession = {
      id: Date.now(),
      title: "New Chat",
      messages: [],
      createdAt: new Date().toISOString(),
      showResult: false,
      resultData: "",
      isGenerating: false,
      input: "",
    };

    setSessions((prev) => [newSession, ...prev]);
    setCurrentSessionId(newSession.id);
    setMessages([]);
    setShowResult(false);
    setResultData("");
    setInput("");
    setLoading(false);
    setIsGenerating(false);
  }, []);

  const loadSession = useCallback(
    (sessionId) => {
      const session = sessions.find((s) => s.id === sessionId);
      if (session) {
        setCurrentSessionId(sessionId);
        syncSessionToViewState(session);
      }
    },
    [sessions, syncSessionToViewState]
  );

  const deleteSession = useCallback(
    (sessionId) => {
      setSessions((prev) => {
        const updatedSessions = prev.filter((s) => s.id !== sessionId);

        if (currentSessionId === sessionId) {
          if (updatedSessions.length > 0) {
            setTimeout(() => loadSession(updatedSessions[0].id), 0);
          } else {
            setTimeout(() => createNewSession(), 0);
          }
        }

        return updatedSessions;
      });
    },
    [currentSessionId, loadSession, createNewSession]
  );

  const updateSessionMessages = useCallback(
    (newMessages, additionalState = {}) => {
      setSessions((prev) =>
        prev.map((session) =>
          session.id === currentSessionId
            ? {
                ...session,
                messages: newMessages,
                title:
                  newMessages.find((m) => m.role === "user")?.content?.slice(
                    0,
                    20
                  ) || "New Chat",
                showResult:
                  additionalState.showResult !== undefined
                    ? additionalState.showResult
                    : session.showResult,
                resultData:
                  additionalState.resultData !== undefined
                    ? additionalState.resultData
                    : session.resultData,
                isGenerating:
                  additionalState.isGenerating !== undefined
                    ? additionalState.isGenerating
                    : session.isGenerating,
                input:
                  additionalState.input !== undefined
                    ? additionalState.input
                    : session.input,
              }
            : session
        )
      );
    },
    [currentSessionId]
  );

  // 首次进入页面：如果有持久化数据则恢复，否则创建新会话
  useEffect(() => {
    if (hasBootstrappedRef.current) return;

    if (sessions.length === 0) {
      hasBootstrappedRef.current = true;
      createNewSession();
      return;
    }

    const fallbackSession = sessions[0];
    const selectedSession =
      sessions.find((s) => s.id === currentSessionId) || fallbackSession;
    if (!selectedSession) return;

    hasBootstrappedRef.current = true;
    if (currentSessionId !== selectedSession.id) {
      setCurrentSessionId(selectedSession.id);
    }
    syncSessionToViewState(selectedSession);
  }, [sessions, currentSessionId, createNewSession, syncSessionToViewState]);

  useSessionPersistence(sessions, currentSessionId);

  return {
    sessions,
    currentSessionId,
    recentPrompt,
    showResult,
    loading,
    resultData,
    messages,
    isGenerating,
    input,
    setRecentPrompt,
    setShowResult,
    setLoading,
    setResultData,
    setMessages,
    setIsGenerating,
    setInput,
    createNewSession,
    loadSession,
    deleteSession,
    updateSessionMessages,
  };
};

export default useSessionManager;
