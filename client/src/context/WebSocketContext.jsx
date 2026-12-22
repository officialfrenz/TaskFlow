import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';

const WebSocketContext = createContext(null);

const WS_URL =
  import.meta.env.VITE_WS_URL ||
  (window.location.protocol === 'https:' ? 'wss://' : 'ws://') +
  window.location.hostname +
  (window.location.port ? ':' + window.location.port : '') +
  '/ws';

export function WebSocketProvider({ children }) {
  const [ws, setWs] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  const listenersRef = useRef(new Map()); // eventType -> Set<callbacks>
  const subscribedProjectsRef = useRef(new Set());

  const addListener = useCallback((eventType, callback) => {
    if (!listenersRef.current.has(eventType)) {
      listenersRef.current.set(eventType, new Set());
    }
    listenersRef.current.get(eventType).add(callback);
    return () => {
      listenersRef.current.get(eventType).delete(callback);
    };
  }, []);

  const emit = useCallback((eventType, data) => {
    const set = listenersRef.current.get(eventType);
    if (set) {
      for (const cb of set) cb(data);
    }
  }, []);

  const connect = useCallback(async () => {
    try {
      const res = await fetch('/auth/ws-token', {
        credentials: 'include',
      });
      if (!res.ok) {
        setError('Not authenticated');
        return;
      }
      const { token } = await res.json();
      const socket = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);

      socket.onopen = () => {
        setConnected(true);
        setError(null);
        // Re-subscribe to previously subscribed projects
        for (const projectId of subscribedProjectsRef.current) {
          socket.send(JSON.stringify({ type: 'subscribe', projectId }));
        }
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          emit(msg.type, msg);
        } catch (err) {
          // ignore malformed messages
        }
      };

      socket.onclose = () => {
        setConnected(false);
        setWs(null);
      };

      socket.onerror = () => {
        setError('WebSocket connection error');
      };

      setWs(socket);
    } catch (err) {
      setError(err.message || 'WebSocket connection failed');
    }
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (ws) ws.close();
    };
  }, [connect]);

  const subscribe = useCallback((projectId) => {
    subscribedProjectsRef.current.add(projectId);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'subscribe', projectId }));
    }
  }, [ws]);

  const unsubscribe = useCallback((projectId) => {
    subscribedProjectsRef.current.delete(projectId);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'unsubscribe', projectId }));
    }
  }, [ws]);

  const sendTyping = useCallback((projectId, taskId) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'typing', projectId, taskId }));
    }
  }, [ws]);

  const value = {
    connected,
    error,
    subscribe,
    unsubscribe,
    sendTyping,
    addListener,
    ws,
  };

  return (
    <WebSocketContext.Provider value={value}>{children}</WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const ctx = useContext(WebSocketContext);
  if (!ctx) throw new Error('useWebSocket must be used within WebSocketProvider');
  return ctx;
}
