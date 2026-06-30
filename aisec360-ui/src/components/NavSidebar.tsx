"use client";
import { motion } from "framer-motion";
import { LayoutDashboard, FolderOpen, ScanSearch, BookOpen, Shield, Activity, Play, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DockerStatus } from "@/types";

export type NavPage = "dashboard" | "projects" | "scans" | "knowledge";

interface NavItem {
  id: NavPage;
  label: string;
  icon: React.ElementType;
}

const NAV_ITEMS: NavItem[] = [
  { id: "dashboard",  label: "Dashboard",      icon: LayoutDashboard },
  { id: "projects",   label: "Projects",        icon: FolderOpen },
  { id: "scans",      label: "Scans",           icon: ScanSearch },
  { id: "knowledge",  label: "Knowledge Base",  icon: BookOpen },
];

interface Props {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  dockerStatus: DockerStatus;
  onDockerStart: () => void;
  onDockerStop: () => void;
  dockerLoading: boolean;
}

export function NavSidebar({ activePage, onNavigate, dockerStatus, onDockerStart, onDockerStop, dockerLoading }: Props) {
  const ready    = dockerStatus.ready;
  const starting = !dockerStatus.ready && dockerStatus.running;

  return (
    <aside className="w-full h-full flex flex-col bg-abyss border-r border-white/[0.06] overflow-hidden">
      {/* Logo */}
      <div className="px-4 py-4 border-b border-white/[0.05]">
        <div className="flex items-center gap-2.5">
          <div className="relative w-8 h-8 flex-none">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center">
              <Shield className="w-4 h-4 text-white" strokeWidth={2.5} />
            </div>
            <div className="absolute -inset-1 rounded-lg bg-brand-500/20 blur-md -z-10" />
          </div>
          <div className="leading-none">
            <p className="font-display font-bold text-sm text-white tracking-tight">AISec360</p>
            <p className="text-[10px] text-brand-500 font-medium mt-0.5 tracking-wide">Get Mythos ready</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 px-2 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const active = activePage === item.id;
          const Icon = item.icon;
          return (
            <motion.button
              key={item.id}
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate(item.id)}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 text-left",
                active
                  ? "bg-brand-500/10 text-brand-400 border-l-2 border-brand-500 -ml-0.5 pl-[14px]"
                  : "text-[#666] hover:text-[#999] hover:bg-white/[0.04]"
              )}
            >
              <Icon className="w-4 h-4 flex-none" />
              {item.label}
            </motion.button>
          );
        })}
      </nav>

      {/* System status */}
      <div className="px-4 py-4 border-t border-white/[0.05] bg-[#090909] flex-none">
        <div className="flex items-center gap-2 mb-3">
          <div className="relative">
            <motion.div
              animate={{ scale: ready ? [1, 1.3, 1] : 1 }}
              transition={{ repeat: Infinity, duration: 2 }}
              className={cn(
                "w-2 h-2 rounded-full",
                ready    ? "bg-brand-500" :
                starting ? "bg-neon-amber" :
                           "bg-[#444]"
              )}
            />
            {ready && (
              <div className="absolute inset-0 rounded-full bg-brand-500 animate-ping opacity-50" />
            )}
          </div>
          <span className={cn(
            "text-[10px] font-bold tracking-wide uppercase",
            ready    ? "text-brand-400" :
            starting ? "text-neon-amber" :
                       "text-[#555]"
          )}>
            {ready ? "Sandbox Online" : starting ? "Starting System..." : "Sandbox Offline"}
          </span>
        </div>

        <button
          disabled={dockerLoading || starting}
          onClick={ready ? onDockerStop : onDockerStart}
          className={cn(
            "w-full py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all duration-200 border",
            ready
              ? "bg-[#181818] hover:bg-neon-red/10 border-white/[0.08] hover:border-neon-red/30 text-white hover:text-neon-red"
              : starting
              ? "bg-[#141414] border-white/[0.05] text-[#555] cursor-not-allowed"
              : "bg-brand-500/10 hover:bg-brand-500/20 border-brand-500/25 hover:border-brand-500/40 text-brand-400"
          )}
        >
          {dockerLoading || starting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#555]" />
              <span>Please wait...</span>
            </>
          ) : ready ? (
            <>
              <X className="w-3.5 h-3.5" />
              <span>Stop Sandbox</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-brand-400/20" />
              <span>Start Sandbox</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
