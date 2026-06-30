"use client";
import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MousePointer2, X, AlertTriangle, ZoomIn } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  active: boolean;
  screenshotUrl?: string;
  message?: string;
  onSubmit: (x: number, y: number) => void;
  onDismiss: () => void;
}

export function HITLOverlay({ active, screenshotUrl, message, onSubmit, onDismiss }: Props) {
  const imgRef   = useRef<HTMLImageElement>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);

  const handleClick = (e: React.MouseEvent<HTMLImageElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * (e.currentTarget.naturalWidth || rect.width));
    const y = Math.round(((e.clientY - rect.top) / rect.height) * (e.currentTarget.naturalHeight || rect.height));
    onSubmit(x, y);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLImageElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setCursor({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-6"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="w-full max-w-3xl bg-[#111] border border-neon-amber/30 rounded-2xl overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center gap-3 px-5 py-4 border-b border-neon-amber/20 bg-neon-amber/5">
              <div className="w-8 h-8 rounded-xl bg-neon-amber/15 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4 text-neon-amber" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Action Needed</h2>
                <p className="text-xs text-neon-amber/70">
                  {message || "Please show the AI where to click by tapping the target element in the screenshot below."}
                </p>
              </div>
              <button
                onClick={onDismiss}
                className="ml-auto p-1.5 rounded-lg text-[#555] hover:text-white hover:bg-white/[0.06] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Instructions */}
            <div className="flex items-center gap-6 px-5 py-3 border-b border-white/[0.06]">
              {[
                { icon: ZoomIn,        text: "View the screenshot below" },
                { icon: MousePointer2, text: "Click the target element"  },
              ].map(({ icon: Icon, text }, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-[#666]">
                  <div className="w-5 h-5 rounded-full bg-neon-amber/10 border border-neon-amber/20 flex items-center justify-center text-[10px] font-bold text-neon-amber">
                    {i + 1}
                  </div>
                  <Icon className="w-3.5 h-3.5 text-neon-amber/60" />
                  {text}
                </div>
              ))}
            </div>

            {/* Screenshot */}
            <div className="p-4 bg-black/30">
              {screenshotUrl ? (
                <div className="relative rounded-xl overflow-hidden border border-white/[0.08] cursor-crosshair">
                  <img
                    ref={imgRef}
                    src={screenshotUrl}
                    alt="Agent screenshot — click the target element"
                    className="w-full object-contain max-h-[60vh] block"
                    onClick={handleClick}
                    onMouseMove={handleMouseMove}
                    onMouseLeave={() => setCursor(null)}
                    draggable={false}
                  />
                  {/* Cursor crosshair preview */}
                  {cursor && (
                    <div
                      className="pointer-events-none absolute"
                      style={{ left: cursor.x, top: cursor.y, transform: "translate(-50%,-50%)" }}
                    >
                      <div className="w-6 h-6 rounded-full border-2 border-neon-amber/80 bg-neon-amber/10 flex items-center justify-center">
                        <div className="w-1 h-1 rounded-full bg-neon-amber" />
                      </div>
                    </div>
                  )}
                  {/* Scan overlay */}
                  <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-xl">
                    <div
                      className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-neon-amber/50 to-transparent"
                      style={{ animation: "scanLine 2.5s linear infinite" }}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center h-48 rounded-xl border border-white/[0.07] bg-surface">
                  <div className="text-center">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                      className="mx-auto mb-3"
                    >
                      <MousePointer2 className="w-8 h-8 text-neon-amber/40" />
                    </motion.div>
                    <p className="text-xs text-[#555]">Loading screenshot…</p>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-5 py-3 border-t border-white/[0.06]">
              <p className="text-xs text-[#555]">Click anywhere in the screenshot to send the coordinates to the AI agent.</p>
              <button
                onClick={onDismiss}
                className="px-4 py-2 rounded-lg text-xs font-medium text-[#666] hover:text-white border border-white/[0.1] hover:bg-white/[0.04] transition-all"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
