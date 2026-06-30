"use client";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Square, ChevronDown, ChevronRight, Loader2, CheckCircle2,
  AlertCircle, Wrench, MessageSquare, ArrowDown, Clock,
  Eye, EyeOff, Cpu
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn, phaseColor, phaseLabel, formatDuration, formatTime } from "@/lib/utils";
import type { TimelineItem, PhaseType } from "@/types";

interface Props {
  items: TimelineItem[];
  isLive: boolean;
  onStop: () => void;
  sessionPrompt?: string;
}

// ─── Phase badge ─────────────────────────────────────────────────────────────
function PhaseBadge({ phase }: { phase: PhaseType }) {
  const color = phaseColor(phase);
  const label = phaseLabel(phase);
  return (
    <span
      className="inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full border"
      style={{ color, borderColor: `${color}40`, background: `${color}12` }}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

// ─── Tool call card ───────────────────────────────────────────────────────────
function ToolCard({ item }: { item: Extract<TimelineItem, { kind: "tool-call" }> }) {
  const [expanded, setExpanded] = useState(false);
  const isRunning = item.status === "running";
  const isError   = item.status === "error";
  const color = phaseColor(item.agent);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-white/[0.07] bg-[#191919] overflow-hidden"
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.02] transition-colors"
      >
        {/* Tool icon */}
        <div className="w-6 h-6 rounded-md flex items-center justify-center flex-none"
          style={{ background: `${color}15` }}>
          {isRunning
            ? <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}><Loader2 className="w-3.5 h-3.5" style={{ color }} /></motion.div>
            : isError
            ? <AlertCircle className="w-3.5 h-3.5 text-neon-red" />
            : <CheckCircle2 className="w-3.5 h-3.5" style={{ color }} />
          }
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-white font-mono">{item.tool}</span>
            <PhaseBadge phase={item.agent} />
          </div>
          {item.argsPreview && (
            <p className="text-[11px] text-[#555] mt-0.5 truncate font-mono">{item.argsPreview}</p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-none">
          {item.durationMs !== undefined && (
            <span className="text-[10px] text-[#444] font-mono">{formatDuration(item.durationMs)}</span>
          )}
          <span className={cn(
            "text-[10px] font-semibold px-1.5 py-0.5 rounded",
            isRunning ? "text-neon-amber bg-neon-amber/10" :
            isError   ? "text-neon-red bg-neon-red/10" :
                        "text-brand-400 bg-brand-500/10"
          )}>
            {isRunning ? "running" : isError ? "error" : "done"}
          </span>
          <motion.div animate={{ rotate: expanded ? 180 : 0 }}>
            <ChevronDown className="w-3.5 h-3.5 text-[#444]" />
          </motion.div>
        </div>
      </button>

      <AnimatePresence>
        {expanded && item.output && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            className="overflow-hidden border-t border-white/[0.05]"
          >
            <pre className="px-4 py-3 text-[11px] text-[#777] font-mono whitespace-pre-wrap overflow-x-auto max-h-48 overflow-y-auto">
              {typeof item.output === "string" ? item.output : JSON.stringify(item.output, null, 2)}
            </pre>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Agent message bubble ─────────────────────────────────────────────────────
function AgentBubble({ item }: { item: Extract<TimelineItem, { kind: "agent-message" }> }) {
  const color = phaseColor(item.agent);
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex gap-3"
    >
      <div className="flex-none w-6 h-6 rounded-full flex items-center justify-center mt-0.5"
        style={{ background: `${color}20`, border: `1px solid ${color}40` }}>
        <Cpu className="w-3 h-3" style={{ color }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[11px] font-semibold" style={{ color }}>
            {phaseLabel(item.agent)}
          </span>
          <span className="text-[10px] text-[#444]">{formatTime(item.timestamp)}</span>
          {item.streaming && (
            <motion.span
              animate={{ opacity: [1, 0, 1] }}
              transition={{ repeat: Infinity, duration: 0.8 }}
              className="w-1.5 h-3.5 bg-brand-500 rounded-sm inline-block ml-0.5"
            />
          )}
        </div>
        <div className="prose-dark text-sm">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{item.content || " "}</ReactMarkdown>
        </div>
      </div>
    </motion.div>
  );
}

// ─── User prompt bubble ───────────────────────────────────────────────────────
function UserBubble({ item }: { item: Extract<TimelineItem, { kind: "user-prompt" }> }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-4"
    >
      <div className="flex items-center gap-2 mb-2">
        <div className="w-5 h-5 rounded-full bg-brand-500/20 border border-brand-500/30 flex items-center justify-center">
          <span className="text-[9px] font-bold text-brand-400">YOU</span>
        </div>
        <span className="text-[11px] text-[#555]">{formatTime(item.timestamp)}</span>
      </div>
      <div className="prose-dark text-sm">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{item.content}</ReactMarkdown>
      </div>
    </motion.div>
  );
}

// ─── Phase change divider ─────────────────────────────────────────────────────
function PhaseDivider({ item }: { item: Extract<TimelineItem, { kind: "phase-change" }> }) {
  const color = phaseColor(item.phase);
  const ICONS: Record<PhaseType, string> = {
    recon:    "🔍",
    scanner:  "🛡️",
    exploit:  "⚡",
    reporter: "📋",
    __orch__: "🤖",
    unknown:  "•",
  };
  return (
    <motion.div
      initial={{ opacity: 0, scaleX: 0 }}
      animate={{ opacity: 1, scaleX: 1 }}
      className="flex items-center gap-3 py-2"
    >
      <div className="h-px flex-1" style={{ background: `${color}30` }} />
      <div className="flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold"
        style={{ color, borderColor: `${color}40`, background: `${color}10` }}>
        <span>{ICONS[item.phase]}</span>
        <span>{phaseLabel(item.phase)}</span>
      </div>
      <div className="h-px flex-1" style={{ background: `${color}30` }} />
    </motion.div>
  );
}

// ─── Error bubble ─────────────────────────────────────────────────────────────
function ErrorBubble({ item }: { item: Extract<TimelineItem, { kind: "error-bubble" }> }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex gap-2 p-3 rounded-xl bg-neon-red/8 border border-neon-red/20"
    >
      <AlertCircle className="w-4 h-4 text-neon-red flex-none mt-0.5" />
      <p className="text-xs text-neon-red/80">{item.message}</p>
    </motion.div>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────
function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full py-20 text-center px-6">
      <div className="relative mb-6">
        <div className="w-16 h-16 rounded-2xl bg-brand-500/8 border border-brand-500/20 flex items-center justify-center">
          <MessageSquare className="w-7 h-7 text-brand-500/40" />
        </div>
        <div className="absolute -inset-2 rounded-3xl bg-brand-500/5 blur-xl" />
      </div>
      <p className="text-sm font-medium text-[#444] mb-1">No scan selected</p>
      <p className="text-xs text-[#333]">Select a scan from the list to view activity</p>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export function ExecutionJourney({ items, isLive, onStop, sessionPrompt }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [nearBottom, setNearBottom] = useState(true);
  const [showRaw, setShowRaw] = useState(false);

  // Auto-scroll when new items arrive
  useEffect(() => {
    if (nearBottom && isLive) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [items.length, nearBottom, isLive]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setNearBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 100);
  };

  if (!items.length && !sessionPrompt) return <EmptyState />;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex-none flex items-center justify-between px-5 py-3 border-b border-white/[0.05]">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-brand-400" />
          <span className="text-sm font-semibold text-white">Agent Messages &amp; Activity</span>
          {isLive && (
            <motion.span
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
              className="text-[10px] text-brand-400 font-semibold px-2 py-0.5 rounded-full bg-brand-500/10 border border-brand-500/20"
            >
              LIVE
            </motion.span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowRaw(!showRaw)}
            className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-white/[0.05] bg-white/[0.02] text-[#777] hover:text-white hover:border-white/[0.1] hover:bg-white/[0.04] transition-all"
          >
            {showRaw ? <Eye className="w-3.5 h-3.5 text-brand-400" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{showRaw ? "Hide Technical Logs" : "Show Technical Logs"}</span>
          </button>
          {isLive && (
            <button
              onClick={onStop}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-neon-red border border-neon-red/20 hover:bg-neon-red/10 transition-all"
            >
              <Square className="w-3 h-3" />
              Stop
            </button>
          )}
        </div>
      </div>

      {/* Scroll area */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-5 py-4 space-y-3 no-scrollbar"
      >
        {items.map((item) => {
          switch (item.kind) {
            case "user-prompt":
              return <UserBubble key={item.id} item={item} />;
            case "phase-change":
              return <PhaseDivider key={item.id} item={item} />;
            case "agent-message":
              return <AgentBubble key={item.id} item={item} />;
            case "tool-call":
              if (showRaw) {
                return <ToolCard key={item.id} item={item} />;
              }
              if (item.status === "running") {
                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2 text-xs text-[#555] px-9 py-1"
                  >
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-400" />
                    <span>Running task: <span className="font-mono text-white/[0.6]">{item.tool}</span>...</span>
                  </motion.div>
                );
              }
              return null;
            case "error-bubble":
              return <ErrorBubble key={item.id} item={item} />;
            default:
              return null;
          }
        })}
        <div ref={bottomRef} />
      </div>

      {/* Jump to bottom */}
      <AnimatePresence>
        {!nearBottom && (
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            onClick={() => bottomRef.current?.scrollIntoView({ behavior: "smooth" })}
            className="absolute bottom-16 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-4 py-1.5
              bg-brand-500 text-black text-xs font-bold rounded-full shadow-glow-sm z-10"
          >
            <ArrowDown className="w-3 h-3" />
            Jump to latest
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
