import { useEffect } from "react";

const STORAGE_KEY = "yuan-chat-sessions-v1";

export const getInitialSessionData = () => {
  if (typeof window === "undefined") {
    return { sessions: [], currentSessionId: null };
  }

  try {
    const rawData = window.localStorage.getItem(STORAGE_KEY);
    if (!rawData) {
      return { sessions: [], currentSessionId: null };
    }

    const parsed = JSON.parse(rawData);
    const sessions = Array.isArray(parsed?.sessions) ? parsed.sessions : [];
    const currentSessionId =
      parsed?.currentSessionId !== undefined ? parsed.currentSessionId : null;

    return { sessions, currentSessionId };
  } catch (error) {
    console.error("Failed to read persisted sessions:", error);
    return { sessions: [], currentSessionId: null };
  }
};

const useSessionPersistence = (sessions, currentSessionId) => {
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ sessions, currentSessionId })
      );
    } catch (error) {
      console.error("Failed to persist sessions:", error);
    }
  }, [sessions, currentSessionId]);
};

export default useSessionPersistence;
