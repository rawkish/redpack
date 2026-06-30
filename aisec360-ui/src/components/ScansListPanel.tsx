"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Search, CheckCircle2, Clock, AlertCircle, Loader2, XCircle,
} from "lucide-react";
import { cn, modelLabel, truncate } from "@/lib/utils";
import type { Session, SessionStatus } from "@/types";

interface Props {
  sessions: Session[];
  loading: boolean;
  activeId: string | null;
  onSelect: (s: Session) => void;
  onNew: () => void;
}

type Filter = "all" | "running" | "done";

const STATUS_ICON: Record<SessionStatus, React.ReactNode> = {
  running: (
    <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: "linear" }}>
      <Loader2 className="w-4 h-4 text-brand-500" />
    </motion.div>
  ),
  paused:  <Clock className="w-4 h-4 text-neon-amber" />,
  done:    <CheckCircle2 className="w-4 h-4 text-brand-500" />,
  error:   <XCircle className="w-4 h-4 text-neon-red" />,
  pending: <Clock className="w-4 h-4 text-[#555]" />,
  stopped: <XCircle className="w-4 h-4 text-[#555]" />,
};

function scanLabel(s: Session): string {
  if (s.target) {
    try {
      const url = new URL(s.target);
      return url.hostname.replace(/^www\./, "");
    } catch {
      return truncate(s.target, 40);
    }
  }
  return truncate(s.prompt, 40);
}

function formatScanDate(s: Session): string {
  try {
    const d = s.created_at ? new Date(s.created_at) : new Date();
    return d.toLocaleString("en-GB", {
      day: "numeric", month: "numeric", year: "numeric",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
      hour12: false,
    });
  } catch { return ""; }
}

export function ScansListPanel({ sessions, loading, activeId, onSelect, onNew }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const filtered = sessions.filter((s) => {
    const matchFilter =
      filter === "all" ||
      (filter === "running" && (s.status === "running" || s.status === "paused")) ||
      (filter === "done"    && s.status === "done");
    const q = query.toLowerCase();
    const matchQuery = !q || (s.target || s.prompt).toLowerCase().includes(q);
    return matchFilter && matchQuery;
  });

  const FILTERS: { id: Filter; label: string }[] = [
    { id: "all",     label: "All Scans" },
    { id: "running", label: "Running"   },
    { id: "done",    label: "Completed" },
  ];

  return (
    <div className="w-full h-full flex flex-col bg-depth border-r border-white/[0.06] overflow-hidden">
      {/* Header */}
      <div className="px-5 pt-5 pb-4 flex-none">
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-xl font-bold text-white tracking-tight">Scans</h1>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onNew}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-500/10 border border-brand-500/30
              text-brand-400 text-xs font-semibold hover:bg-brand-500/20 hover:border-brand-500/50 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            New Scan
          </motion.button>
        </div>
        <p className="text-xs text-[#555] mb-4">Monitor security scan progress and results</p>

        {/* Filter tabs */}
        <div className="flex items-center gap-1 mb-4">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                filter === f.id
                  ? "bg-brand-500/10 border border-brand-500/30 text-brand-400"
                  : "text-[#555] hover:text-[#888] border border-transparent"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#444]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scans by name..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-surface border border-white/[0.07] text-xs text-[#888]
              placeholder:text-[#444] focus:outline-none focus:border-brand-500/40 focus:bg-white/[0.03] transition-all"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-2 pb-2">
        {loading && !filtered.length && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 text-brand-500 animate-spin" />
          </div>
        )}
        <AnimatePresence mode="popLayout">
          {filtered.map((s, i) => {
            const isActive = s.session_id === activeId;
            return (
              <motion.button
                key={s.session_id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ delay: i * 0.03 }}
                onClick={() => onSelect(s)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-3 mb-1.5 rounded-lg text-left transition-all duration-150 border",
                  isActive
                    ? "bg-brand-500/8 border-brand-500/30 shadow-glow-sm"
                    : "border-transparent hover:bg-white/[0.025] hover:border-white/[0.07]"
                )}
              >
                <div className="flex-none">{STATUS_ICON[s.status]}</div>
                <div className="flex-1 min-w-0">
                  <p className={cn(
                    "text-sm font-medium truncate",
                    isActive ? "text-white" : "text-[#ccc]"
                  )}>
                    {scanLabel(s)}
                  </p>
                  <p className="text-[11px] text-[#555] mt-0.5">
                    WEB • {formatScanDate(s)}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </AnimatePresence>

        {!loading && filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <AlertCircle className="w-8 h-8 text-[#333] mb-3" />
            <p className="text-sm text-[#444]">No scans found</p>
            <p className="text-xs text-[#333] mt-1">Start a new security scan</p>
          </div>
        )}
      </div>
    </div>
  );
}
