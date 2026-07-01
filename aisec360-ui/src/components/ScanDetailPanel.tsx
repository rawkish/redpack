"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown, ChevronRight, Download, RefreshCw, Trash2,
  ExternalLink, CheckCircle2, Clock, AlertTriangle, FileText,
  Loader2, Shield, Target, Users, AlertCircle, Maximize2,
  Cpu
} from "lucide-react";
import { cn, modelLabel, formatDuration } from "@/lib/utils";
import type { Session, Todo, TokenStats, Finding } from "@/types";

// ─── Severity config ──────────────────────────────────────────────────────────
const SEVERITY = {
  Critical: { color: "#ef4444", bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.3)" },
  High:     { color: "#f97316", bg: "rgba(249,115,22,0.12)", border: "rgba(249,115,22,0.3)" },
  Medium:   { color: "#f59e0b", bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.3)" },
  Low:      { color: "#3b82f6", bg: "rgba(59,130,246,0.12)", border: "rgba(59,130,246,0.3)" },
  Info:     { color: "#6366f1", bg: "rgba(99,102,241,0.12)", border: "rgba(99,102,241,0.3)" },
};
type SeverityKey = keyof typeof SEVERITY;

function FindingCard({ finding, sessionId }: { finding: Finding; sessionId: string }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = SEVERITY[finding.severity] || SEVERITY.Info;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-lg overflow-hidden bg-[#141414] border-l-2"
      style={{ borderLeftColor: cfg.color }}
    >
      <div className="flex items-start gap-3 p-4">
        {/* Badges Column */}
        <div className="flex flex-col gap-1.5 flex-none items-start mt-0.5">
          {/* Severity badge */}
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded"
            style={{ color: cfg.color, background: cfg.bg }}
          >
            {finding.severity}
          </span>
          {/* Status badge */}
          <span className={cn(
            "text-[9px] font-semibold px-1.5 py-0.5 rounded uppercase tracking-wider",
            finding.status === "confirmed"   ? "text-brand-400 bg-brand-500/10" :
            finding.status === "theoretical" ? "text-violet-400 bg-violet-500/10" :
                                               "text-[#777] bg-[#1a1a1a]"
          )}>
            {finding.status}
          </span>
          {/* Source agent label */}
          <span className="text-[9px] text-[#444] font-mono uppercase tracking-wider">
            via {finding.source_agent}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white leading-tight">{finding.title}</p>
          {finding.url && (
            <a
              href={finding.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-brand-500/70 hover:text-brand-400 mt-0.5 block truncate transition-colors font-mono"
            >
              {finding.method ? `${finding.method.toUpperCase()} ` : ""}{finding.url}
            </a>
          )}

          {/* Metadata Row */}
          <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[10px] text-[#555]">
            {finding.cvss_estimated !== undefined && (
              <span>CVSS: <span className="text-white/[0.6]">{finding.cvss_estimated.toFixed(1)}</span></span>
            )}
            {finding.parameter && (
              <span>Param: <span className="text-white/[0.6] font-mono">{finding.parameter}</span></span>
            )}
            {finding.discovered_at && (
              <span>Discovered: <span className="text-white/[0.6]">{new Date(finding.discovered_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span></span>
            )}
          </div>

          {finding.description && (
            <AnimatePresence>
              {expanded && (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-[#777] leading-relaxed">
                    {finding.description}
                  </p>
                  {finding.evidence && (
                    <div className="p-2.5 rounded bg-black/40 font-mono text-[10px] text-brand-300/80 border border-white/[0.03] overflow-x-auto whitespace-pre no-scrollbar">
                      {finding.evidence}
                    </div>
                  )}
                </div>
              )}
            </AnimatePresence>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-none">
          <button className="p-1.5 rounded-lg text-[#555] hover:text-brand-400 hover:bg-brand-500/10 transition-all text-xs font-medium flex items-center gap-1">
            <RefreshCw className="w-3 h-3" />
            <span className="hidden sm:inline text-[10px]">Revalidate</span>
          </button>
          {finding.filePath && (
            <a
              href={`/api/sessions/${sessionId}/file?path=${encodeURIComponent(finding.filePath)}`}
              target="_blank"
              className="p-1.5 rounded-lg text-[#555] hover:text-white hover:bg-white/[0.06] transition-all"
              title="View Source File"
            >
              <FileText className="w-3.5 h-3.5" />
            </a>
          )}
          {finding.poc_path && (
            <a
              href={`/api/sessions/${sessionId}/file?path=${encodeURIComponent(finding.poc_path)}`}
              target="_blank"
              className="p-1.5 rounded-lg text-[#555] hover:text-white hover:bg-white/[0.06] transition-all flex items-center gap-0.5"
              title="View POC Script/Output"
            >
              <FileText className="w-3.5 h-3.5 text-brand-400" />
              <span className="text-[9px] hidden md:inline">POC</span>
            </a>
          )}
          {finding.description && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="p-1.5 rounded-lg text-[#555] hover:text-white hover:bg-white/[0.06] transition-all"
            >
              <motion.div animate={{ rotate: expanded ? 180 : 0 }}>
                <ChevronDown className="w-3.5 h-3.5" />
              </motion.div>
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// ─── Agent row ────────────────────────────────────────────────────────────────
interface AgentRow { name: string; count: number; description?: string }

function AgentCard({ agent }: { agent: AgentRow }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="border-b border-white/[0.04] last:border-0">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 py-3 px-4 hover:bg-white/[0.02] transition-colors text-left"
      >
        <div className="w-2 h-2 rounded-full bg-brand-500 flex-none" />
        <span className="flex-1 text-sm text-[#ccc]">{agent.name}</span>
        <span className="text-sm font-bold text-white mr-2">{agent.count}</span>
        <motion.div animate={{ rotate: expanded ? 90 : 0 }}>
          <ChevronRight className="w-3.5 h-3.5 text-[#444]" />
        </motion.div>
      </button>
      <AnimatePresence>
        {expanded && agent.description && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden px-4 pb-3"
          >
            <p className="text-xs text-[#666] leading-relaxed bg-[#191919] border border-white/[0.05] rounded-lg p-3">
              {agent.description}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Token stats bar ──────────────────────────────────────────────────────────
function TokenBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px]">
        <span className="text-[#666]">{label}</span>
        <span className="text-[#aaa] font-mono">{value.toLocaleString()}</span>
      </div>
      <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          className="h-full rounded-full"
          style={{ background: color }}
        />
      </div>
    </div>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface Props {
  session: Session | null;
  todos: Todo[];
  tokens: TokenStats;
  findings: Finding[];
  agents: AgentRow[];
  files: string[];
  onDelete: () => void;
  onDownloadReport: () => void;
  onRevalidateAll: () => void;
  onDownloadFindings: () => void;
}

type Tab = "journey" | "findings" | "progress" | "compute";

const TABS: { id: Tab; label: string }[] = [
  { id: "journey",  label: "Activity"  },
  { id: "findings", label: "Findings"  },
  { id: "progress", label: "Progress"  },
  { id: "compute",  label: "AI Compute" },
];

export function ScanDetailPanel({
  session, todos, tokens, findings, agents, files, onDelete,
  onDownloadReport, onRevalidateAll, onDownloadFindings
}: Props) {
  const [activeTab, setTab] = useState<Tab>("journey");

  if (!session) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-8 py-20">
        <div className="w-16 h-16 rounded-2xl bg-brand-500/8 border border-brand-500/15 flex items-center justify-center mb-4">
          <Shield className="w-7 h-7 text-brand-500/30" />
        </div>
        <p className="text-sm font-medium text-[#444]">Select a scan to view details</p>
        <p className="text-xs text-[#333] mt-1">Click any scan in the list to get started</p>
      </div>
    );
  }

  const isRunning   = session.status === "running" || session.status === "paused";
  const isDone      = session.status === "done";
  const totalTokens = tokens.input + tokens.output;

  // Parse target URLs (comma/space/newline separated)
  const targetUrls = session.target
    ? session.target.split(/[\n,\s]+/).filter(Boolean).slice(0, 3)
    : [];

  // Severity counts
  const sevCounts = findings.reduce((acc, f) => {
    acc[f.severity] = (acc[f.severity] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* ── Scan header ── */}
      <div className="flex-none px-6 py-4 border-b border-white/[0.06]">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-white leading-tight truncate">
              {session.target
                ? (() => { try { return new URL(session.target).hostname; } catch { return session.target.slice(0, 50); } })()
                : session.prompt.slice(0, 60)
              }
            </h2>
            <p className="text-xs text-[#555] mt-0.5">
              WEB Scan
            </p>
          </div>

          {/* Status + actions */}
          <div className="flex items-center gap-1.5 flex-none">
            <span className={cn(
              "text-xs font-bold px-2 py-0.5 rounded-md",
              isDone
                ? "text-brand-400 bg-brand-500/10"
                : isRunning
                ? "text-neon-amber bg-neon-amber/10"
                : "text-neon-red bg-neon-red/10"
            )}>
              {isDone ? "Completed" : isRunning ? "Running…" : session.status}
            </span>
            <button className="p-1.5 rounded-lg text-[#555] hover:text-white hover:bg-white/[0.06] transition-all" title="Fullscreen">
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onDownloadReport}
              className="p-1.5 rounded-lg text-[#555] hover:text-white hover:bg-white/[0.06] transition-all"
              title="Download Report"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onDelete}
              className="p-1.5 rounded-lg text-[#555] hover:text-neon-red hover:bg-neon-red/10 transition-all"
              title="Delete Scan"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Targets */}
        {targetUrls.length > 0 && (
          <div className="mb-3">
            <p className="text-xs text-[#555] mb-1.5">
              <span className="text-[#444]">Target:</span>{" "}
              {targetUrls.map((url, i) => (
                <span key={i}>
                  <a href={url} target="_blank" className="text-brand-500/70 hover:text-brand-400 transition-colors">{url}</a>
                  {i < targetUrls.length - 1 && "  "}
                </span>
              ))}
            </p>
          </div>
        )}

        {/* Stats row */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="p-3 rounded-lg bg-[#141414] text-center">
            <p className="text-xl font-bold text-white">{agents.length || "—"}</p>
            <p className="text-[11px] text-[#555] mt-0.5">Agents</p>
          </div>
          <div className="p-3 rounded-lg bg-[#141414] text-center">
            <p className="text-xl font-bold text-neon-amber">{findings.length || "—"}</p>
            <p className="text-[11px] text-[#555] mt-0.5">Findings</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 border-b border-white/[0.06] -mx-6 px-6 -mb-4">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "py-2 text-xs font-medium transition-all border-b-2 relative",
                activeTab === t.id
                  ? "border-brand-500 text-brand-400 font-semibold"
                  : "border-transparent text-[#555] hover:text-[#888]"
              )}
            >
              {t.label}
              {t.id === "findings" && findings.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-neon-amber/15 text-neon-amber text-[10px] font-bold">
                  {findings.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ── Tab content ── */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-6 py-4">
        <AnimatePresence mode="wait">
          {/* Activity tab — agents list */}
          {activeTab === "journey" && (
            <motion.div key="journey" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {agents.length > 0 ? (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Users className="w-3.5 h-3.5 text-[#555]" />
                    <span className="text-xs font-semibold text-[#666] uppercase tracking-wider">
                      Agents (click for details)
                    </span>
                  </div>
                  <div className="rounded-lg overflow-hidden bg-[#141414]">
                    {agents.map((a) => <AgentCard key={a.name} agent={a} />)}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#444] text-center py-8">No agent activity yet.</p>
              )}
            </motion.div>
          )}

          {/* Findings tab */}
          {activeTab === "findings" && (
            <motion.div key="findings" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {findings.length > 0 ? (
                <>
                  {/* Severity summary */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-neon-amber" />
                      <span className="text-sm font-semibold text-white">Findings ({findings.length})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={onRevalidateAll}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold
                          text-brand-400 border border-brand-500/25 hover:bg-brand-500/10 transition-all"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Revalidate All
                      </button>
                      <button
                        onClick={onDownloadFindings}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold
                          text-brand-400 border border-brand-500/25 hover:bg-brand-500/10 transition-all"
                      >
                        <Download className="w-3 h-3" />
                        Download All (ZIP)
                      </button>
                    </div>
                  </div>

                  {/* Severity pills */}
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {(Object.entries(SEVERITY) as [SeverityKey, typeof SEVERITY.High][])
                      .filter(([key]) => sevCounts[key])
                      .map(([key, cfg]) => (
                        <span
                          key={key}
                          className="text-[10px] font-bold px-2 py-1 rounded-full"
                          style={{ color: cfg.color, background: cfg.bg, border: `1px solid ${cfg.border}` }}
                        >
                          {sevCounts[key]} {key}
                        </span>
                      ))
                    }
                  </div>

                  <div className="space-y-2">
                    {findings.map((f) => (
                      <FindingCard key={f.id} finding={f} sessionId={session.session_id} />
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center py-12 text-center">
                  <Shield className="w-8 h-8 text-[#333] mb-3" />
                  <p className="text-sm text-[#444]">No findings yet</p>
                  <p className="text-xs text-[#333] mt-1">
                    {isRunning ? "Scan in progress…" : "No vulnerabilities detected."}
                  </p>
                </div>
              )}
            </motion.div>
          )}

          {/* Progress tab */}
          {activeTab === "progress" && (
            <motion.div key="progress" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {todos.length > 0 ? (
                <div className="space-y-2">
                  {todos.map((todo, i) => {
                    const text = todo.content || todo.title || todo.task || todo.text || todo.description || `Task ${i + 1}`;
                    const status = todo.status || todo.state || "pending";
                    return (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="flex items-center gap-3 p-3 rounded-xl bg-[#191919] border border-white/[0.06]"
                      >
                        <div className={cn(
                          "w-5 h-5 rounded-full flex items-center justify-center flex-none",
                          status === "done"        && "bg-brand-500/20 text-brand-400",
                          status === "in_progress" && "bg-neon-amber/20 text-neon-amber",
                          status === "error"       && "bg-neon-red/20 text-neon-red",
                          status === "pending"     && "bg-white/[0.06] text-[#444]",
                        )}>
                          {status === "done"        && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {status === "in_progress" && <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}><Loader2 className="w-3.5 h-3.5" /></motion.div>}
                          {status === "error"       && <AlertCircle className="w-3.5 h-3.5" />}
                          {status === "pending"     && <Clock className="w-3.5 h-3.5" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={cn(
                            "text-xs font-medium leading-relaxed",
                            status === "done"   ? "text-[#888] line-through" :
                            status === "error"  ? "text-neon-red" :
                            status === "in_progress" ? "text-white" :
                                                       "text-[#777]"
                          )}>
                            {String(text)}
                          </p>
                        </div>
                        <span className={cn(
                          "text-[10px] font-semibold flex-none",
                          status === "done"        && "text-brand-400",
                          status === "in_progress" && "text-neon-amber",
                          status === "error"       && "text-neon-red",
                          status === "pending"     && "text-[#444]",
                        )}>
                          {status}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#444] text-center py-8">No tasks yet.</p>
              )}
            </motion.div>
          )}

          {/* AI Compute tab */}
          {activeTab === "compute" && (
            <motion.div key="compute" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#191919] border border-white/[0.07]">
                  <div className="flex items-center gap-2 mb-4">
                    <Cpu className="w-4 h-4 text-brand-400" />
                    <span className="text-sm font-semibold text-white">Token Usage</span>
                  </div>
                  <div className="space-y-3">
                    <TokenBar label="Input tokens"       value={tokens.input}       max={totalTokens || 1} color="#10b981" />
                    <TokenBar label="Output tokens"      value={tokens.output}      max={totalTokens || 1} color="#38bdf8" />
                    <TokenBar label="Cache read"         value={tokens.cache_read}  max={totalTokens || 1} color="#f59e0b" />
                    <TokenBar label="Cache write"        value={tokens.cache_write} max={totalTokens || 1} color="#a855f7" />
                  </div>
                  <div className="mt-4 pt-4 border-t border-white/[0.06] flex justify-between items-center">
                    <span className="text-xs text-[#555]">Total tokens</span>
                    <span className="text-lg font-bold text-white font-mono">{totalTokens.toLocaleString()}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: "Input",       value: tokens.input,       color: "#10b981" },
                    { label: "Output",      value: tokens.output,      color: "#38bdf8" },
                    { label: "Cache Read",  value: tokens.cache_read,  color: "#f59e0b" },
                    { label: "Cache Write", value: tokens.cache_write, color: "#a855f7" },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="p-3 rounded-xl bg-[#191919] border border-white/[0.06]">
                      <p className="text-xs text-[#555] mb-1">{label}</p>
                      <p className="text-base font-bold font-mono" style={{ color }}>
                        {value.toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="p-3 rounded-xl bg-[#191919] border border-white/[0.06]">
                  <p className="text-xs text-[#555] mb-1">Model</p>
                  <p className="text-sm text-[#aaa] font-mono">{modelLabel(session.model)}</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
