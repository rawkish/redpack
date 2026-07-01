// ─── Session ────────────────────────────────────────────────────────────────
export type SessionStatus = "running" | "paused" | "done" | "error" | "pending" | "stopped";

export interface Session {
  session_id: string;
  prompt: string;
  target: string;
  model: string;
  provider?: string;
  status: SessionStatus;
  created_at?: string;
  updated_at?: string;
}

// ─── Docker ─────────────────────────────────────────────────────────────────
export interface DockerStatus {
  ready: boolean;
  running: boolean;
  name?: string;
}

// ─── Todo / Progress ─────────────────────────────────────────────────────────
export type TodoStatus = "pending" | "in_progress" | "done" | "error";

export interface Todo {
  id?: string;
  content?: string;
  title?: string;
  task?: string;
  text?: string;
  description?: string;
  status?: TodoStatus;
  state?: TodoStatus;
}

// ─── Timeline Events ──────────────────────────────────────────────────────────
export type EventType = "text" | "tool_start" | "tool_end" | "error" | "progress" | "hitl" | "user";

export interface TextEvent {
  type: "text";
  agent?: string;
  content: string;
  run_id?: string;
}

export interface ToolStartEvent {
  type: "tool_start";
  tool: string;
  tool_call_id?: string;
  run_id?: string;
  agent?: string;
  args?: Record<string, unknown>;
  args_preview?: string;
}

export interface ToolEndEvent {
  type: "tool_end";
  tool: string;
  tool_call_id?: string;
  run_id?: string;
  agent?: string;
  output?: unknown;
  duration_ms?: number;
  status?: "ok" | "error";
}

export interface ErrorEvent {
  type: "error";
  message: string;
}

export interface HITLEvent {
  type: "hitl";
  screenshot?: string;
  message?: string;
}

export interface ProgressEvent {
  type: "progress";
  todos: Todo[];
}

export type AgentEvent =
  | TextEvent
  | ToolStartEvent
  | ToolEndEvent
  | ErrorEvent
  | HITLEvent
  | ProgressEvent;

// ─── Timeline Item (rendered) ─────────────────────────────────────────────────
export type PhaseType = "recon" | "scanner" | "exploit" | "reporter" | "__orch__" | "unknown";

export type TimelineItemKind = "agent-message" | "tool-call" | "phase-change" | "user-prompt" | "error-bubble";

export interface AgentMessage {
  id: string;
  kind: "agent-message";
  agent: PhaseType;
  content: string;
  streaming?: boolean;
  timestamp: Date;
}

export interface ToolCall {
  id: string;
  kind: "tool-call";
  agent: PhaseType;
  tool: string;
  args?: Record<string, unknown>;
  argsPreview?: string;
  output?: string;
  status?: "running" | "ok" | "error";
  durationMs?: number;
  timestamp: Date;
  runId?: string;
}

export interface PhaseChange {
  id: string;
  kind: "phase-change";
  phase: PhaseType;
  timestamp: Date;
}

export interface UserPrompt {
  id: string;
  kind: "user-prompt";
  content: string;
  timestamp: Date;
}

export interface ErrorBubble {
  id: string;
  kind: "error-bubble";
  message: string;
  timestamp: Date;
}

export type TimelineItem = AgentMessage | ToolCall | PhaseChange | UserPrompt | ErrorBubble;

// ─── Files ──────────────────────────────────────────────────────────────────
export interface WorkspaceFile {
  path: string;
  name?: string;
  size?: number;
  type?: string;
}

// ─── Log Entry ───────────────────────────────────────────────────────────────
export type LogLevel = "info" | "tool" | "msg" | "err" | "debug";

export interface LogEntry {
  id: string;
  level: LogLevel;
  text: string;
  timestamp: Date;
  targetId?: string;
}

// ─── Token Stats ──────────────────────────────────────────────────────────────
export interface TokenStats {
  input: number;
  output: number;
  cache_read: number;
  cache_write: number;
}

// ─── HITL State ───────────────────────────────────────────────────────────────
export interface HITLState {
  active: boolean;
  screenshotUrl?: string;
  message?: string;
  sessionId?: string;
}

// ─── Finding ─────────────────────────────────────────────────────────────────
export interface Finding {
  id: string;
  title: string;
  severity: "Critical" | "High" | "Medium" | "Low" | "Info";
  status: "unconfirmed" | "confirmed" | "theoretical";
  source_agent: "scanner" | "exploit" | "reporter";
  url?: string;
  parameter?: string;
  method?: string;
  description?: string;
  evidence?: string;
  poc_path?: string;
  cvss_estimated?: number;
  discovered_at?: string;
  filePath?: string;
}
