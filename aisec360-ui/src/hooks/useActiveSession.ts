"use client";
import { useState, useCallback, useRef } from "react";
import { useSSE } from "./useSSE";
import {
  getHistory, getTodos, getFiles, stopSession, submitHITL, getFileUrl, getFindings
} from "@/lib/api";
import {
  agentToPhase, uniqueId, filePrettyPath, fileExtension
} from "@/lib/utils";
import type {
  Session, TimelineItem, AgentMessage, ToolCall, PhaseChange, UserPrompt,
  ErrorBubble, Todo, TokenStats, HITLState, PhaseType, Finding
} from "@/types";

const EMPTY_TOKENS: TokenStats = { input: 0, output: 0, cache_read: 0, cache_write: 0 };

function parseSeverity(text: string): Finding["severity"] {
  const t = text.toUpperCase();
  if (t.includes("CRITICAL")) return "Critical";
  if (t.includes("HIGH"))     return "High";
  if (t.includes("MEDIUM"))   return "Medium";
  if (t.includes("LOW"))      return "Low";
  return "Info";
}

function fileToFinding(path: string, sessionId: string): Finding | null {
  const ext  = fileExtension(path);
  const name = filePrettyPath(path);
  if (!["md", "html", "txt", "json"].includes(ext)) return null;
  const sev = parseSeverity(name);
  return {
    id:       uniqueId(),
    title:    name.replace(/\.(md|html|txt|json)$/i, "").replace(/[-_]/g, " "),
    severity: sev,
    url:      undefined,
    filePath: path,
  };
}

export function useActiveSession(onSessionUpdate?: () => void) {
  const [session,      setSession]      = useState<Session | null>(null);
  const [timeline,     setTimeline]     = useState<TimelineItem[]>([]);
  const [todos,        setTodos]        = useState<Todo[]>([]);
  const [tokens,       setTokens]       = useState<TokenStats>(EMPTY_TOKENS);
  const [findings,     setFindings]     = useState<Finding[]>([]);
  const [agents,       setAgents]       = useState<{ name: string; count: number; description?: string }[]>([]);
  const [files,        setFiles]        = useState<string[]>([]);
  const [hitl,         setHITL]         = useState<HITLState>({ active: false });
  const [isLive,       setIsLive]       = useState(false);

  // Streaming message accumulator (per-agent bubble)
  const streamMap = useRef<Map<string, string>>(new Map());
  // Pending tool calls
  const toolMap   = useRef<Map<string, string>>(new Map()); // runId → timeline item id
  // Seen phases
  const seenPhases = useRef<Set<PhaseType>>(new Set());

  // ── Reset on session change ────────────────────────────────────────────────
  const reset = useCallback(() => {
    setTimeline([]);
    setTodos([]);
    setTokens(EMPTY_TOKENS);
    setFindings([]);
    setAgents([]);
    setFiles([]);
    setHITL({ active: false });
    setIsLive(false);
    streamMap.current.clear();
    toolMap.current.clear();
    seenPhases.current.clear();
  }, []);

  // ── Append timeline item ───────────────────────────────────────────────────
  const push = useCallback((item: TimelineItem) => {
    setTimeline((prev) => [...prev, item]);
  }, []);

  const updateLast = useCallback((id: string, updater: (item: TimelineItem) => TimelineItem) => {
    setTimeline((prev) => prev.map((item) => (item.id === id ? updater(item) : item)));
  }, []);

  // ── SSE event handler ──────────────────────────────────────────────────────
  const handleEvent = useCallback((e: { event_type: string; data: Record<string, unknown> }) => {
    const d = e.data;

    // Auto-transition pending session to running when first event is received
    setSession((prev) => {
      if (prev && prev.status === "pending" && !["done", "end", "error", "ping"].includes(e.event_type)) {
        setTimeout(() => onSessionUpdate?.(), 0);
        return { ...prev, status: "running" };
      }
      return prev;
    });

    switch (e.event_type) {
      case "text": {
        const agent  = agentToPhase(d.agent as string | undefined);
        const token  = (d.content as string) || (d.token as string) || (d.text as string) || "";
        const key    = agent;

        // Phase change
        if (!seenPhases.current.has(agent)) {
          seenPhases.current.add(agent);
          push({ id: uniqueId(), kind: "phase-change", phase: agent, timestamp: new Date() } as PhaseChange);
        }

        // Check if there's an existing streaming bubble for this agent
        const existingId = streamMap.current.get(key);
        if (existingId) {
          updateLast(existingId, (item) => {
            if (item.kind !== "agent-message") return item;
            return { ...item, content: item.content + token, streaming: true };
          });
        } else {
          const id = uniqueId();
          streamMap.current.set(key, id);
          push({
            id, kind: "agent-message", agent, content: token,
            streaming: true, timestamp: new Date()
          } as AgentMessage);
        }
        break;
      }

      case "text_end": {
        const agent = agentToPhase(d.agent as string | undefined);
        const key   = agent;
        const id    = streamMap.current.get(key);
        if (id) {
          updateLast(id, (item) => item.kind === "agent-message" ? { ...item, streaming: false } : item);
          streamMap.current.delete(key);
        }
        break;
      }

      case "tool_start": {
        const agent    = agentToPhase(d.agent as string | undefined);
        const tool     = (d.tool as string) || "tool";
        const runId    = (d.run_id as string) || uniqueId();
        const preview  = d.args_preview as string | undefined;
        // Backend sends "input" not "args"; fall back to either field
        const input    = (d.input ?? d.args) as Record<string, unknown> | undefined;
        const id       = uniqueId();
        toolMap.current.set(runId, id);

        push({
          id, kind: "tool-call", agent, tool,
          args: input, argsPreview: preview,
          status: "running", timestamp: new Date(), runId,
        } as ToolCall);

        // Track agent:
        // - "task" tool calls carry the sub-agent identity in input.subagent_type
        // - All other tools use the resolved agent field (usually "__orch__")
        const subagentRaw = tool === "task"
          ? ((input?.subagent_type ?? input?.subagent) as string | undefined)
          : undefined;
        const displayName = subagentRaw ? subagentLabel(subagentRaw) : phaseLabel(agent);

        setAgents((prev) => {
          const exists = prev.find((a) => a.name === displayName);
          if (exists) return prev.map((a) => a.name === displayName ? { ...a, count: a.count + 1 } : a);
          return [...prev, { name: displayName, count: 1 }];
        });
        break;
      }

      case "tool_end": {
        const runId = (d.run_id as string) || "";
        const id    = toolMap.current.get(runId);
        if (id) {
          updateLast(id, (item) => {
            if (item.kind !== "tool-call") return item;
            return {
              ...item,
              output:     typeof d.output === "string" ? d.output : d.output ? JSON.stringify(d.output) : undefined,
              status:     (d.status as "ok" | "error") || "ok",
              durationMs: d.duration_ms as number | undefined,
            };
          });
          toolMap.current.delete(runId);
        }
        break;
      }

      case "progress":
      case "todos":
      case "write_todos": {
        const raw = (d.todos || d.data) as Todo[] | undefined;
        if (Array.isArray(raw)) setTodos(raw);
        break;
      }

      case "tokens": {
        setTokens({
          input:       (d.input_tokens as number)                || 0,
          output:      (d.output_tokens as number)               || 0,
          cache_read:  (d.cache_read_input_tokens as number)     || 0,
          cache_write: (d.cache_creation_input_tokens as number) || 0,
        });
        break;
      }

      case "hitl": {
        setHITL({
          active:        true,
          screenshotUrl: d.screenshot as string | undefined,
          message:       d.message as string | undefined,
        });
        break;
      }

      case "error": {
        push({
          id: uniqueId(), kind: "error-bubble",
          message: (d.message as string) || "An error occurred",
          timestamp: new Date(),
        } as ErrorBubble);
        break;
      }

      case "message": {
        push({
          id: uniqueId(),
          kind: "agent-message",
          agent: "__orch__",
          content: (d.content as string) || "",
          timestamp: new Date(),
        } as AgentMessage);
        break;
      }

      case "done":
      case "end": {
        setIsLive(false);
        setSession((prev) => prev ? { ...prev, status: "done" } : prev);
        getFindings(d.session_id as string || session?.session_id || "").then((f) => setFindings(f || [])).catch(() => {});
        onSessionUpdate?.();
        break;
      }
    }
  }, [push, updateLast, session, onSessionUpdate]);

  // ── SSE connection ─────────────────────────────────────────────────────────
  useSSE({
    sessionId: session?.session_id ?? null,
    enabled:   isLive,
    onMessage: handleEvent,
    onOpen:    () => setIsLive(true),
  });

  // ── Load a session (switch) ────────────────────────────────────────────────
  const loadSession = useCallback(async (s: Session) => {
    reset();
    setSession(s);

    const live = s.status === "running" || s.status === "paused" || s.status === "pending";
    setIsLive(live);

    // Push user prompt
    push({
      id: uniqueId(), kind: "user-prompt",
      content: `**Starting Scan: web**\n\n${s.prompt}`,
      timestamp: new Date(s.created_at || Date.now()),
    } as UserPrompt);

    if (!live) {
      // Replay history
      try {
        const h = await getHistory(s.session_id);
        const sum = h.summary;
        if (sum?.tokens) {
          setTokens({
            input:       sum.tokens.input_tokens                || 0,
            output:      sum.tokens.output_tokens               || 0,
            cache_read:  sum.tokens.cache_read_input_tokens     || 0,
            cache_write: sum.tokens.cache_creation_input_tokens || 0,
          });
        }
        if (sum?.todos?.length) setTodos(sum.todos);
        for (const ev of (h.events || [])) {
          handleEvent({ event_type: ev.event_type, data: ev.data });
        }
      } catch { /* ignore */ }
    }

    // Load files
    try {
      const r = await getFiles(s.session_id);
      setFiles(r.files || []);
    } catch { /* ignore */ }

    // Load findings from backend
    try {
      const f = await getFindings(s.session_id);
      setFindings(f || []);
    } catch { /* ignore */ }
  }, [reset, push, handleEvent]);

  // ── HITL ───────────────────────────────────────────────────────────────────
  const handleHITL = useCallback(async (x: number, y: number) => {
    if (!session) return;
    try {
      await submitHITL(session.session_id, x, y);
      setHITL({ active: false });
    } catch { /* ignore */ }
  }, [session]);

  // ── Stop ───────────────────────────────────────────────────────────────────
  const stop = useCallback(async () => {
    if (!session) return;
    try { await stopSession(session.session_id); } catch { /* ignore */ }
    setIsLive(false);
    setSession((prev) => prev ? { ...prev, status: "stopped" } : prev);
    getFindings(session.session_id).then((f) => setFindings(f || [])).catch(() => {});
    onSessionUpdate?.();
  }, [session, onSessionUpdate]);

  return {
    session, timeline, todos, tokens, findings, agents, files,
    hitl, isLive,
    loadSession, handleHITL, stop, reset,
    setHITL, setFindings, setAgents,
  };
}

function phaseLabel(phase: PhaseType): string {
  const map: Record<PhaseType, string> = {
    recon:    "Web Content Discovery Agent",
    scanner:  "JS Analysis & Endpoint Extraction Agent",
    exploit:  "Exploitation Agent",
    reporter: "Reporting Agent",
    __orch__: "Orchestrator",
    unknown:  "Processing Agent",
  };
  return map[phase] ?? "Agent";
}

/**
 * Maps a raw sub-agent name (from task tool's subagent_type input field)
 * to a human-readable display name for the Activity tab.
 * Falls back to a title-cased version of the raw name for unknown agents.
 */
function subagentLabel(raw: string): string {
  const map: Record<string, string> = {
    recon:      "Web Content Discovery Agent",
    scanner:    "JS Analysis & Endpoint Extraction Agent",
    exploit:    "Exploitation Agent",
    reporter:   "Reporting Agent",
    "burp-poc": "Burp PoC Agent",
    __orch__:   "Orchestrator",
    unknown:    "Processing Agent",
  };
  const lower = raw.toLowerCase();
  return map[lower] ?? raw.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
