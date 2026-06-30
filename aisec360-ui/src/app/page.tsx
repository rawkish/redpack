"use client";
import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Shield, ScanSearch, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

import { NavSidebar, type NavPage } from "@/components/NavSidebar";
import { ScansListPanel }           from "@/components/ScansListPanel";
import { ExecutionJourney }         from "@/components/ExecutionJourney";
import { ScanDetailPanel }          from "@/components/ScanDetailPanel";
import { NewScanWizard }            from "@/components/NewScanWizard";
import { HITLOverlay }              from "@/components/HITLOverlay";
import { DeleteConfirmDialog }      from "@/components/DeleteConfirmDialog";
import KnowledgeBasePage            from "@/components/KnowledgeBasePage";

import { useDockerStatus }          from "@/hooks/useDockerStatus";
import { useSessions }              from "@/hooks/useSessions";
import { useActiveSession }         from "@/hooks/useActiveSession";

import type { Session } from "@/types";

export default function Home() {
  const [activePage,   setActivePage]   = useState<NavPage>("scans");
  const [showWizard,   setShowWizard]   = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);
  const [splitMode,    setSplitMode]    = useState<"detail" | "journey">("detail");

  // Layout resizing & collapse states
  const [navWidth, setNavWidth] = useState(220);
  const [navMinimized, setNavMinimized] = useState(false);

  const [scansWidth, setScansWidth] = useState(320);
  const [scansMinimized, setScansMinimized] = useState(false);

  const [detailWidth, setDetailWidth] = useState(440);
  const [detailMinimized, setDetailMinimized] = useState(false);

  const [activeResizer, setActiveResizer] = useState<"nav" | "scans" | "detail" | null>(null);

  const startResizing = useCallback((e: React.MouseEvent, type: "nav" | "scans" | "detail") => {
    e.preventDefault();
    setActiveResizer(type);
    const startX = e.clientX;
    const startWidth = type === "nav" ? navWidth : type === "scans" ? scansWidth : detailWidth;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      if (type === "nav") {
        const newWidth = Math.max(160, Math.min(320, startWidth + deltaX));
        setNavWidth(newWidth);
      } else if (type === "scans") {
        const newWidth = Math.max(240, Math.min(480, startWidth + deltaX));
        setScansWidth(newWidth);
      } else if (type === "detail") {
        const newWidth = Math.max(300, Math.min(600, startWidth - deltaX));
        setDetailWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setActiveResizer(null);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  }, [navWidth, scansWidth, detailWidth]);

  const docker   = useDockerStatus();
  const sessions = useSessions();
  const active   = useActiveSession(sessions.load);

  // Load sessions on mount
  useEffect(() => { sessions.load(); }, []);

  // Select session handler
  const handleSelect = useCallback(async (s: Session) => {
    await active.loadSession(s);
  }, [active]);

  // New session handler
  const handleCreate = useCallback(async (payload: {
    prompt: string; target: string; model: string; load_memory: boolean;
  }) => {
    const s = await sessions.create(payload);
    await active.loadSession(s);
  }, [sessions, active]);

  // Delete
  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteTarget) return;
    await sessions.remove(deleteTarget.id);
    if (active.session?.session_id === deleteTarget.id) {
      active.reset();
    }
    setDeleteTarget(null);
  }, [deleteTarget, sessions, active]);

  return (
    <div className="flex h-screen overflow-hidden bg-void text-white relative">
      {/* ── Left nav ── */}
      <div
        style={{ width: navMinimized ? 0 : navWidth }}
        className={cn(
          "flex-none h-full overflow-hidden relative flex flex-col",
          activeResizer ? "" : "transition-[width] duration-300 ease-in-out"
        )}
      >
        <NavSidebar
          activePage={activePage}
          onNavigate={setActivePage}
          dockerStatus={docker.status}
          dockerLoading={docker.loading}
          onDockerStart={docker.start}
          onDockerStop={docker.stop}
        />
      </div>

      {/* Nav Resize Handle & Collapse Trigger */}
      {!navMinimized && (
        <div
          onMouseDown={(e) => startResizing(e, "nav")}
          className="group relative w-[3px] hover:w-1.5 bg-white/[0.04] hover:bg-brand-500/50 cursor-col-resize flex-none z-30 transition-all duration-150"
        >
          <button
            onClick={() => setNavMinimized(true)}
            className="absolute top-1/2 -translate-y-1/2 -right-3 w-6 h-6 rounded-full border border-white/[0.08] bg-[#1a1a1a] hover:bg-[#252525] hover:border-brand-500/30 flex items-center justify-center text-[#777] hover:text-white transition-all opacity-0 group-hover:opacity-100 shadow-lg z-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Collapsed Nav Sidebar restore strip */}
      {navMinimized && (
        <button
          onClick={() => setNavMinimized(false)}
          className="w-12 h-full flex-none bg-[#0c0c0c] hover:bg-[#121212] border-r border-white/[0.05] flex flex-col items-center py-5 gap-5 transition-colors z-20 cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shadow-md">
            <Shield className="w-3.5 h-3.5 text-white" />
          </div>
          <div className="h-px w-6 bg-white/[0.05]" />
          <ChevronRight className="w-4 h-4 text-brand-400" />
        </button>
      )}

      {/* ── Scans list ── */}
      <AnimatePresence mode="wait">
        {activePage === "scans" && (
          <motion.div
            key="scans-list"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            style={{ width: scansMinimized ? 0 : scansWidth }}
            className={cn(
              "flex-none h-full overflow-hidden relative flex flex-col",
              activeResizer ? "" : "transition-[width] duration-300 ease-in-out"
            )}
          >
            <ScansListPanel
              sessions={sessions.sessions}
              loading={sessions.loading}
              activeId={active.session?.session_id ?? null}
              onSelect={handleSelect}
              onNew={() => setShowWizard(true)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scans Resize Handle & Collapse Trigger */}
      {activePage === "scans" && !scansMinimized && (
        <div
          onMouseDown={(e) => startResizing(e, "scans")}
          className="group relative w-[3px] hover:w-1.5 bg-white/[0.04] hover:bg-brand-500/50 cursor-col-resize flex-none z-30 transition-all duration-150"
        >
          <button
            onClick={() => setScansMinimized(true)}
            className="absolute top-1/2 -translate-y-1/2 -right-3 w-6 h-6 rounded-full border border-white/[0.08] bg-[#1a1a1a] hover:bg-[#252525] hover:border-brand-500/30 flex items-center justify-center text-[#777] hover:text-white transition-all opacity-0 group-hover:opacity-100 shadow-lg z-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Collapsed Scans list restore strip */}
      {activePage === "scans" && scansMinimized && (
        <button
          onClick={() => setScansMinimized(false)}
          className="w-12 h-full flex-none bg-[#0c0c0c] hover:bg-[#121212] border-r border-white/[0.05] flex flex-col items-center py-6 gap-2 transition-colors z-20 cursor-pointer"
        >
          <div className="w-7 h-7 rounded bg-brand-500/10 flex items-center justify-center text-brand-400">
            <ScanSearch className="w-4 h-4" />
          </div>
          <span className="text-[10px] font-bold text-[#555] uppercase tracking-wider [writing-mode:vertical-lr] my-2 select-none">
            Scans List
          </span>
          <ChevronRight className="w-4 h-4 text-brand-400 mt-auto" />
        </button>
      )}

      {/* ── Main content area ── */}
      <div className="flex-1 flex min-w-0 overflow-hidden">
        {activePage === "scans" ? (
          active.session ? (
            // Split: left = execution journey, right = scan detail
            <div className="flex flex-1 overflow-hidden">
              {/* Execution journey (activity/messages) */}
              <div className="flex-1 min-w-0 border-r border-white/[0.05] overflow-hidden relative">
                <ExecutionJourney
                  items={active.timeline}
                  isLive={active.isLive}
                  onStop={active.stop}
                  sessionPrompt={active.session.prompt}
                />
              </div>

              {/* Detail Resize Handle & Collapse Trigger */}
              {!detailMinimized && (
                <div
                  onMouseDown={(e) => startResizing(e, "detail")}
                  className="group relative w-[3px] hover:w-1.5 bg-white/[0.04] hover:bg-brand-500/50 cursor-col-resize flex-none z-30 transition-all duration-150"
                >
                  <button
                    onClick={() => setDetailMinimized(true)}
                    className="absolute top-1/2 -translate-y-1/2 -left-3 w-6 h-6 rounded-full border border-white/[0.08] bg-[#1a1a1a] hover:bg-[#252525] hover:border-brand-500/30 flex items-center justify-center text-[#777] hover:text-white transition-all opacity-0 group-hover:opacity-100 shadow-lg z-40"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Scan detail (telemetry, agents, findings) */}
              <div
                style={{ width: detailMinimized ? 0 : detailWidth }}
                className={cn(
                  "flex-none overflow-hidden flex flex-col bg-depth",
                  activeResizer ? "" : "transition-[width] duration-300 ease-in-out"
                )}
              >
                <ScanDetailPanel
                  session={active.session}
                  todos={active.todos}
                  tokens={active.tokens}
                  findings={active.findings}
                  agents={active.agents}
                  files={active.files}
                  onDelete={() => setDeleteTarget({
                    id:    active.session!.session_id,
                    label: active.session!.target || active.session!.prompt.slice(0, 60),
                  })}
                  onDownloadReport={() => {
                    const url = `/api/sessions/${active.session!.session_id}/file?path=/workspace/reporter/report.html`;
                    window.open(url, "_blank");
                  }}
                  onRevalidateAll={() => { /* future */ }}
                  onDownloadFindings={() => { /* future */ }}
                />
              </div>

              {/* Collapsed Scan Detail restore strip */}
              {detailMinimized && (
                <button
                  onClick={() => setDetailMinimized(false)}
                  className="w-12 h-full flex-none bg-[#0c0c0c] hover:bg-[#121212] border-l border-white/[0.05] flex flex-col items-center py-6 gap-2 transition-colors z-20 cursor-pointer"
                >
                  <div className="w-7 h-7 rounded bg-brand-500/10 flex items-center justify-center text-brand-400">
                    <Activity className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-[#555] uppercase tracking-wider [writing-mode:vertical-lr] my-2 select-none">
                    Scan Detail
                  </span>
                  <ChevronLeft className="w-4 h-4 text-brand-400 mt-auto" />
                </button>
              )}
            </div>
          ) : (
            // No session selected — empty state in main area
            <div className="flex-1 flex items-center justify-center">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center max-w-sm px-6"
              >
                <div className="w-20 h-20 rounded-3xl bg-brand-500/8 border border-brand-500/15 flex items-center justify-center mx-auto mb-5">
                  <svg className="w-9 h-9 text-brand-500/30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                  </svg>
                </div>
                <h2 className="text-base font-semibold text-[#444] mb-2">No scan selected</h2>
                <p className="text-sm text-[#333] mb-5">
                  Pick a scan from the list, or start a new security assessment.
                </p>
                <button
                  onClick={() => setShowWizard(true)}
                  className="px-5 py-2.5 rounded-xl bg-brand-500/10 border border-brand-500/25 text-brand-400 text-sm font-semibold
                    hover:bg-brand-500/20 hover:border-brand-500/40 transition-all"
                >
                  + New Scan
                </button>
              </motion.div>
            </div>
          )
        ) : activePage === "dashboard" ? (
          <DashboardPlaceholder />
        ) : activePage === "knowledge" ? (
          <KnowledgeBasePage />
        ) : (
          <div className="flex-1 flex items-center justify-center text-[#333] text-sm">Coming soon</div>
        )}
      </div>

      {/* ── Overlays ── */}
      <AnimatePresence>
        {showWizard && (
          <NewScanWizard
            key="wizard"
            onClose={() => setShowWizard(false)}
            onSubmit={handleCreate}
          />
        )}
      </AnimatePresence>

      <HITLOverlay
        active={active.hitl.active}
        screenshotUrl={active.hitl.screenshotUrl}
        message={active.hitl.message}
        onSubmit={active.handleHITL}
        onDismiss={() => active.setHITL({ active: false })}
      />

      <DeleteConfirmDialog
        open={!!deleteTarget}
        label={deleteTarget?.label ?? ""}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ─── Dashboard placeholder (matching screenshot style) ───────────────────────
function DashboardPlaceholder() {
  return (
    <div className="flex-1 p-8 overflow-y-auto">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold text-white mb-1">Dashboard</h1>
        <p className="text-sm text-[#555] mb-8">Overview of your security posture</p>

        <div className="grid grid-cols-4 gap-4 mb-8">
          {[
            { label: "Total Scans",   value: "24",  color: "#10b981", sub: "All time" },
            { label: "Active Scans",  value: "2",   color: "#f59e0b", sub: "Running now" },
            { label: "Findings",      value: "183", color: "#f97316", sub: "Across all scans" },
            { label: "Critical",      value: "7",   color: "#ef4444", sub: "Need attention" },
          ].map(({ label, value, color, sub }) => (
            <div key={label} className="p-5 rounded-xl bg-[#161616] border border-white/[0.07]">
              <p className="text-xs text-[#555] mb-2">{label}</p>
              <p className="text-3xl font-bold" style={{ color }}>{value}</p>
              <p className="text-xs text-[#444] mt-1">{sub}</p>
            </div>
          ))}
        </div>

        <div className="p-6 rounded-xl bg-[#161616] border border-white/[0.07]">
          <p className="text-sm font-semibold text-white mb-4">Recent Activity</p>
          <p className="text-xs text-[#444]">Select a scan from the Scans tab to view details.</p>
        </div>
      </motion.div>
    </div>
  );
}
