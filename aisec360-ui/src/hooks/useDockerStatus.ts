"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { getDockerStatus, startDocker, stopDocker } from "@/lib/api";
import type { DockerStatus } from "@/types";

export function useDockerStatus() {
  const [status, setStatus] = useState<DockerStatus>({ ready: false, running: false });
  const [loading, setLoading] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const check = useCallback(async () => {
    try {
      const s = await getDockerStatus();
      setStatus(s);
      // If starting, poll faster
      if (s.running && !s.ready) {
        if (!pollRef.current) {
          pollRef.current = setInterval(check, 3000);
        }
      } else {
        if (pollRef.current) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }
      }
    } catch {
      setStatus({ ready: false, running: false });
    }
  }, []);

  useEffect(() => {
    check();
    const timer = setInterval(check, 15000);
    return () => {
      clearInterval(timer);
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [check]);

  const start = useCallback(async () => {
    setLoading(true);
    try {
      await startDocker();
      setStatus({ ready: false, running: true });
      pollRef.current = setInterval(check, 3000);
    } finally {
      setLoading(false);
    }
  }, [check]);

  const stop = useCallback(async () => {
    setLoading(true);
    try {
      await stopDocker();
      await check();
    } finally {
      setLoading(false);
    }
  }, [check]);

  return { status, loading, start, stop, check };
}
