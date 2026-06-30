"use client";
import { useState, useCallback } from "react";
import { getSessions, createSession, deleteSession } from "@/lib/api";
import type { Session } from "@/types";

export function useSessions() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getSessions();
      setSessions(list.slice().reverse()); // newest first
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  const create = useCallback(
    async (payload: {
      prompt: string;
      target: string;
      model: string;
      load_memory?: boolean;
    }) => {
      const session = await createSession(payload);
      await load();
      return session;
    },
    [load]
  );

  const remove = useCallback(
    async (id: string) => {
      await deleteSession(id);
      await load();
    },
    [load]
  );

  return { sessions, loading, load, create, remove };
}
