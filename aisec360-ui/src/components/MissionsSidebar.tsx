"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Trash2, MoreVertical, Shield, Clock, ChevronRight,
  Target, Loader2, CheckCircle2, AlertCircle, Pause, Circle, XCircle
} from "lucide-react";
import { cn, modelLabel, formatRelativeTime } from "@/lib/utils";
import type { Session, SessionStatus } from "@/types";

interface Props {
  sessions: Session[];
  loading: boolean;
  activeSessionId: string | null;
  onSelect: (s: Session) => void;
  onNew: () => void;
  onDelete: (id: string, label: string) => void;
}

const statusIcon: Record<SessionStatus, React.ReactNode> = {
  running: <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: "linear" }}><Loader2 className="w-3 h-3 text-electric-400" /></motion.div>,
  paused:  <Pause className="w-3 h-3 text-neon-amber" />,
  done:    <CheckCircle2 className="w-3 h-3 text-neon-green" />,
  error:   <AlertCircle className="w-3 h-3 text-neon-red" />,
  pending: <Circle className="w-3 h-3 text-slate-500" />,
  stopped: <XCircle className="w-3 h-3 text-slate-500" />,
};

const statusColor: Record<SessionStatus, string> = {
  running: "text-electric-400",
  paused:  "text-neon-amber",
  done:    "text-neon-green",
  error:   "text-neon-red",
  pending: "text-slate-500",
  stopped: "text-slate-500",
};

function SessionItem({
  session,
  isActive,
  onSelect,
  onDelete,
}: {
  session: Session;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const label = session.target || session.prompt.slice(0, 50);
  const model = modelLabel(session.model);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      whileHover={{ x: 2 }}
      className={cn(
        "group relative flex items-center gap-2 px-3 py-2.5 cursor-pointer rounded-lg mx-2 mb-1",
        "transition-all duration-200 border",
        isActive
          ? "bg-violet-600/10 border-violet-500/30 shadow-[0_0_15px_rgba(124,58,237,0.1)]"
          : "border-transparent hover:bg-white/[0.03] hover:border-white/[0.06]"
      )}
      onClick={onSelect}
    >
      {/* Left accent bar */}
      {isActive && (
        <motion.div
          layoutId="active-bar"
          className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-gradient-to-b from-violet-400 to-electric-400"
        />
      )}

      {/* Icon */}
      <div className={cn(
        "w-7 h-7 rounded-lg flex items-center justify-center flex-none",
        isActive ? "bg-violet-500/20" : "bg-white/[0.04]"
      )}>
        <Target className={cn("w-3.5 h-3.5", isActive ? "text-violet-400" : "text-slate-500")} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          {statusIcon[session.status]}
          <p className={cn(
            "text-xs font-medium truncate",
            isActive ? "text-white" : "text-slate-300"
          )}>
            {label}
          </p>
        </div>
        <p className="text-[10px] text-slate-600 mt-0.5 truncate">{model}</p>
      </div>

      {/* Menu */}
      <div className="relative opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          className="p-1 rounded-md hover:bg-white/10 text-slate-500 hover:text-slate-300 transition-colors"
          onClick={(e) => { e.stopPropagation(); setMenuOpen(!menuOpen); }}
        >
          <MoreVertical className="w-3.5 h-3.5" />
        </button>
        <AnimatePresence>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: -5 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: -5 }}
                className="absolute right-0 top-full mt-1 z-50 bg-elevated border border-white/10 rounded-lg shadow-xl overflow-hidden min-w-[140px]"
              >
                <button
                  className="flex items-center gap-2 w-full px-3 py-2 text-xs text-neon-red hover:bg-red-500/10 transition-colors"
                  onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onDelete(); }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete mission
                </button>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

export function MissionsSidebar({ sessions, loading, activeSessionId, onSelect, onNew, onDelete }: Props) {
  const runningCount = sessions.filter(s => s.status === "running" || s.status === "paused").length;

  return (
    <motion.aside
      initial={{ x: -280, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="flex-none w-60 flex flex-col bg-abyss border-r border-white/[0.06] overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Missions</h2>
            {runningCount > 0 && (
              <p className="text-[10px] text-electric-400 mt-0.5">{runningCount} active</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-600 font-mono">
            {loading && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>{sessions.length}</span>
          </div>
        </div>

        {/* New Scan button */}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={onNew}
          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold
            bg-gradient-to-r from-violet-600/20 to-electric-500/10
            border border-violet-500/30 text-violet-300
            hover:from-violet-600/30 hover:to-electric-500/20 hover:border-violet-400/50
            hover:shadow-glow-sm transition-all duration-300 group"
        >
          <div className="w-5 h-5 rounded-md bg-violet-500/30 flex items-center justify-center group-hover:bg-violet-500/50 transition-colors">
            <Plus className="w-3 h-3" />
          </div>
          New Security Scan
          <ChevronRight className="w-3 h-3 ml-auto opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
        </motion.button>
      </div>

      {/* Divider */}
      <div className="h-px bg-gradient-to-r from-transparent via-white/[0.06] to-transparent mx-4" />

      {/* Session list */}
      <div className="flex-1 overflow-y-auto py-2 no-scrollbar">
        <AnimatePresence mode="popLayout">
          {sessions.length === 0 && !loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-12 px-4 text-center"
            >
              <div className="w-12 h-12 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center mb-3">
                <Shield className="w-5 h-5 text-violet-500/60" />
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                No missions yet.<br />Launch your first security scan.
              </p>
            </motion.div>
          )}

          {sessions.map((session) => (
            <SessionItem
              key={session.session_id}
              session={session}
              isActive={session.session_id === activeSessionId}
              onSelect={() => onSelect(session)}
              onDelete={() => onDelete(session.session_id, session.target || session.prompt.slice(0, 60))}
            />
          ))}
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-white/[0.04]">
        <div className="flex items-center gap-2 text-[10px] text-slate-700">
          <Shield className="w-3 h-3" />
          <span>Powered by deepagents SDK</span>
        </div>
      </div>
    </motion.aside>
  );
}
