"use client";
import { motion } from "framer-motion";
import { Shield, Zap, Activity } from "lucide-react";
import { SandboxStatus } from "./SandboxStatus";
import type { DockerStatus, SessionStatus } from "@/types";
import { cn } from "@/lib/utils";

interface Props {
  dockerStatus: DockerStatus;
  dockerLoading: boolean;
  onDockerStart: () => void;
  onDockerStop: () => void;
  sessionStatus?: SessionStatus | null;
  sessionTarget?: string;
}

const statusConfig: Record<SessionStatus, { label: string; color: string; bg: string }> = {
  running: { label: "SCANNING",  color: "text-electric-400",  bg: "bg-electric-500/10 border-electric-500/30" },
  paused:  { label: "PAUSED",    color: "text-neon-amber",    bg: "bg-neon-amber/10 border-neon-amber/30" },
  done:    { label: "COMPLETE",  color: "text-neon-green",    bg: "bg-neon-green/10 border-neon-green/30" },
  error:   { label: "ERROR",     color: "text-neon-red",      bg: "bg-neon-red/10 border-neon-red/30" },
  pending: { label: "PENDING",   color: "text-slate-400",     bg: "bg-slate-500/10 border-slate-500/30" },
  stopped: { label: "CANCELLED", color: "text-slate-400",     bg: "bg-slate-500/10 border-slate-500/30" },
};

export function Topbar({ dockerStatus, dockerLoading, onDockerStart, onDockerStop, sessionStatus, sessionTarget }: Props) {
  const cfg = sessionStatus ? statusConfig[sessionStatus] : null;

  return (
    <motion.header
      initial={{ y: -60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="flex-none h-14 flex items-center gap-4 px-5 border-b border-white/[0.06] bg-abyss/90 backdrop-blur-xl z-50 relative"
    >
      {/* Logo */}
      <div className="flex items-center gap-2.5 select-none">
        <div className="relative">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-electric-500 flex items-center justify-center shadow-glow-violet">
            <Shield className="w-4 h-4 text-white" strokeWidth={2.5} />
          </div>
          <div className="absolute -inset-1 rounded-xl bg-gradient-to-br from-violet-600/30 to-electric-500/30 blur-md -z-10" />
        </div>
        <div className="flex flex-col leading-none">
          <span className="font-display font-bold text-base tracking-tight text-gradient-violet">
            AISec360
          </span>
          <span className="text-[9px] font-medium text-slate-500 tracking-widest uppercase">
            AI Security Platform
          </span>
        </div>
      </div>

      {/* Session badge */}
      {cfg && sessionTarget && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8, x: -10 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          className={cn(
            "flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold tracking-widest",
            cfg.bg, cfg.color
          )}
        >
          {sessionStatus === "running" && (
            <motion.div
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
              className="w-1.5 h-1.5 rounded-full bg-current"
            />
          )}
          <span>{cfg.label}</span>
          <span className="text-white/30">·</span>
          <span className="font-normal text-white/60 max-w-[200px] truncate">{sessionTarget}</span>
        </motion.div>
      )}

      <div className="flex-1" />

      {/* Live activity pulse */}
      {sessionStatus === "running" && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-center gap-1.5 text-xs text-slate-500"
        >
          <motion.div
            animate={{ scale: [1, 1.3, 1] }}
            transition={{ repeat: Infinity, duration: 1 }}
          >
            <Activity className="w-3 h-3 text-electric-400" />
          </motion.div>
          <span>Live</span>
        </motion.div>
      )}

      {/* Sandbox status */}
      <SandboxStatus
        status={dockerStatus}
        loading={dockerLoading}
        onStart={onDockerStart}
        onStop={onDockerStop}
      />
    </motion.header>
  );
}
