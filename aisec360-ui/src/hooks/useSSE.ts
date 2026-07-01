"use client";
import { useEffect, useRef, useCallback } from "react";

export interface SSEOptions {
  onMessage: (event: { event_type: string; data: Record<string, unknown> }) => void;
  onError?: (err: Event) => void;
  onOpen?: () => void;
  enabled: boolean;
  sessionId: string | null;
}

export function useSSE({ onMessage, onError, onOpen, enabled, sessionId }: SSEOptions) {
  const sseRef = useRef<EventSource | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectMsRef = useRef(1000);

  const onMessageRef = useRef(onMessage);
  const onErrorRef = useRef(onError);
  const onOpenRef = useRef(onOpen);

  useEffect(() => {
    onMessageRef.current = onMessage;
    onErrorRef.current = onError;
    onOpenRef.current = onOpen;
  }, [onMessage, onError, onOpen]);

  const connect = useCallback(() => {
    if (!sessionId || !enabled) return;

    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }

    const host = typeof window !== "undefined" ? window.location.hostname : "localhost";
    const es = new EventSource(`http://${host}:8080/api/sessions/${sessionId}/events`);
    sseRef.current = es;

    es.onopen = () => {
      reconnectMsRef.current = 1000;
      onOpenRef.current?.();
    };

    // The server emits typed SSE events: `event: text\ndata: ...\n\n`
    // Browsers only fire `onmessage` for *unnamed* events (no `event:` field).
    // We must register explicit listeners for every named type the server sends.
    const eventTypes = [
      "text", "text_end", "tool_start", "tool_end",
      "progress", "write_todos", "tokens", "usage",
      "hitl", "error", "done", "end", "status", "ping",
      "todos", "message", "findings_update"
    ] as const;

    eventTypes.forEach((type) => {
      es.addEventListener(type, (e: MessageEvent) => {
        try {
          const raw = JSON.parse(e.data as string) as Record<string, unknown>;
          // Server embeds all payload fields at the top level of the JSON object.
          // Normalise to { event_type, data } so consumers stay simple.
          onMessageRef.current({ event_type: type, data: raw });
        } catch {
          // ignore malformed frames
        }
      });
    });

    // Fallback: unnamed events (shouldn't occur with current server, but kept
    // as a safety net for future bare `data:` frames).
    es.onmessage = (e) => {
      try {
        const parsed = JSON.parse(e.data as string) as { event_type: string; data: Record<string, unknown> };
        onMessageRef.current(parsed);
      } catch {
        // ignore malformed
      }
    };

    es.onerror = (err) => {
      onErrorRef.current?.(err);
      es.close();
      sseRef.current = null;

      if (enabled && sessionId) {
        reconnectRef.current = setTimeout(() => {
          reconnectMsRef.current = Math.min(reconnectMsRef.current * 2, 16000);
          connect();
        }, reconnectMsRef.current);
      }
    };
  }, [sessionId, enabled]);

  const disconnect = useCallback(() => {
    if (reconnectRef.current) {
      clearTimeout(reconnectRef.current);
      reconnectRef.current = null;
    }
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (enabled && sessionId) {
      connect();
    } else {
      disconnect();
    }
    return disconnect;
  }, [enabled, sessionId, connect, disconnect]);

  return { disconnect };
}
