"use client";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { DockerStatus } from "@/types";

interface Props {
  status: DockerStatus;
  loading: boolean;
  onStart: () => void;
  onStop: () => void;
}

export function SandboxStatus({ status, loading, onStart, onStop }: Props) {
  const state = status.ready
    ? "ready"
    : status.running
    ? "starting"
    : "offline";

  const label = {
    ready:    "Sandbox Ready",
    starting: "Starting…",
    offline:  "Sandbox Offline",
  }[state];

  const dot = {
    ready:    "bg-neon-green",
    starting: "bg-neon-amber",
    offline:  "bg-slate-600",
  }[state];

  return (
    <div className="flex items-center gap-2">
      {/* Status indicator */}
      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full glass border border-white/10">
        <div className="relative flex items-center justify-center w-2 h-2">
          <div className={cn("w-2 h-2 rounded-full", dot)} />
          {state === "ready" && (
            <div className="absolute inset-0 rounded-full bg-neon-green animate-ping opacity-60" />
          )}
          {state === "starting" && (
            <div className="absolute inset-0 rounded-full bg-neon-amber animate-ping opacity-60" />
          )}
        </div>
        <span className={cn(
          "text-xs font-medium tracking-wide",
          state === "ready"    && "text-neon-green",
          state === "starting" && "text-neon-amber",
          state === "offline"  && "text-slate-500",
        )}>
          {label}
        </span>
      </div>

      {/* Action button */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        disabled={loading || state === "starting"}
        onClick={state === "ready" ? onStop : onStart}
        className={cn(
          "px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200",
          "border backdrop-blur-sm",
          state === "ready"
            ? "border-red-500/30 text-red-400 hover:bg-red-500/10"
            : "border-violet-500/30 text-violet-400 hover:bg-violet-500/10",
          (loading || state === "starting") && "opacity-50 cursor-not-allowed"
        )}
      >
        {state === "ready" ? "Stop" : "Launch"}
      </motion.button>
    </div>
  );
}
