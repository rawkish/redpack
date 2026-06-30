"use client";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Trash2, X } from "lucide-react";

interface Props {
  open: boolean;
  label: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteConfirmDialog({ open, label, onConfirm, onCancel }: Props) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={(e) => e.target === e.currentTarget && onCancel()}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="w-full max-w-sm mx-4 bg-[#111] border border-white/[0.1] rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="p-5">
              <div className="w-10 h-10 rounded-xl bg-neon-red/10 border border-neon-red/20 flex items-center justify-center mb-3">
                <AlertTriangle className="w-5 h-5 text-neon-red" />
              </div>
              <h3 className="text-sm font-bold text-white mb-1">Delete Scan</h3>
              <p className="text-xs text-[#666] leading-relaxed">
                Are you sure you want to delete <span className="text-[#aaa] font-medium">{label}</span>?
                This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center gap-2 px-5 pb-5">
              <button
                onClick={onCancel}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium text-[#666] border border-white/[0.1] hover:bg-white/[0.04] hover:text-white transition-all"
              >
                Cancel
              </button>
              <button
                onClick={onConfirm}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold
                  bg-neon-red/15 border border-neon-red/30 text-neon-red hover:bg-neon-red/25 transition-all"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
