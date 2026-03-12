"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Camera, RotateCcw, Clock, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  snapshotActive: boolean;
  snapshotTimestamp: string | null;
  onResumeLive: () => void;
}

function formatTs(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-GB", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function SnapshotBanner({ snapshotActive, snapshotTimestamp, onResumeLive }: Props) {
  return (
    <AnimatePresence>
      {snapshotActive && (
        <motion.div
          initial={{ opacity: 0, y: -16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -16, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          className={cn(
            "flex items-center justify-between gap-4 px-5 py-3 rounded-xl",
            "bg-amber-500/15 border border-amber-500/40",
            "shadow-[0_0_24px_rgba(245,158,11,0.2)] backdrop-blur-sm"
          )}
        >
          {/* Left: icon + label */}
          <div className="flex items-center gap-3">
            <motion.div
              animate={{ scale: [1, 1.12, 1] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0"
            >
              <Camera className="w-4 h-4 text-amber-400" />
            </motion.div>

            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="text-xs font-headline font-bold uppercase tracking-[0.2em] text-amber-300">
                  Snapshot Mode Active
                </span>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-headline uppercase tracking-wider bg-amber-500/20 border border-amber-500/30 text-amber-400">
                  STATIC
                </span>
              </div>
              {snapshotTimestamp && (
                <span className="flex items-center gap-1 text-[10px] font-mono text-amber-300/70">
                  <Clock className="w-3 h-3 shrink-0" />
                  Captured: {formatTs(snapshotTimestamp)}
                </span>
              )}
            </div>
          </div>

          {/* Right: resume button */}
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={onResumeLive}
            id="snapshot-resume-btn"
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg shrink-0",
              "bg-amber-500/20 border border-amber-500/40 hover:bg-amber-500/30",
              "text-[10px] font-headline uppercase tracking-widest text-amber-300",
              "transition-colors"
            )}
          >
            <RotateCcw className="w-3 h-3" />
            Resume Live
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
