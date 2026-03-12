"use client";

import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, Camera, CheckCircle2, AlertTriangle, Loader2, FileJson } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchSnapshot } from "@/lib/api/simulation";
import type { SnapshotRoller } from "@/lib/api/simulation";

// ── Defaults used when a CSV row is missing a field ─────────────────────────

const FIELD_DEFAULTS: Record<string, number> = {
  temperature: 450, vibration: 0.22, rpm: 120,
  load: 0.5, wear: 0.05, thermal_stress: 0.2, vibration_spike: 0,
};

const FIELDS = ["temperature","vibration","rpm","load","wear","thermal_stress","vibration_spike"] as const;
const ROLLER_IDS = ["RLR-001","RLR-002","RLR-003","RLR-004","RLR-005"];

// ── Parsers ───────────────────────────────────────────────────────────────────

function parseCSV(text: string) {
  const lines  = text.trim().split(/\r?\n/);
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  return lines.slice(1).map((line, idx) => {
    const vals = line.split(",");
    const row: Record<string, unknown> = {
      roller_id: ROLLER_IDS[idx] ?? `RLR-00${idx + 1}`,
    };
    FIELDS.forEach((f) => {
      const col = header.indexOf(f);
      row[f] = col >= 0 ? parseFloat(vals[col]) || FIELD_DEFAULTS[f] : FIELD_DEFAULTS[f];
    });
    // Allow roller_id override from CSV
    const ridCol = header.indexOf("roller_id");
    if (ridCol >= 0 && vals[ridCol]) row.roller_id = vals[ridCol].trim();
    return row;
  });
}

function parseJSON(text: string) {
  return JSON.parse(text);
}

// ── Component ─────────────────────────────────────────────────────────────────

interface Props {
  onSnapshotLoaded: (rollers: SnapshotRoller[], ts: string) => void;
  snapshotActive: boolean;
}

export function SnapshotLoader({ onSnapshotLoaded, snapshotActive }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [status,  setStatus]  = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const uploadFile = useCallback(async (file: File) => {
    setStatus("loading");
    setMessage(null);
    try {
      const text = await file.text();
      let rows: unknown[];
      if (file.name.endsWith(".csv")) {
        rows = parseCSV(text);
      } else {
        const parsed = parseJSON(text);
        rows = Array.isArray(parsed) ? parsed : parsed.rollers ?? [parsed];
      }

      // POST to backend – uses the existing API_BASE from simulation.ts via fetch directly
      const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
      const postRes = await fetch(`${API_BASE}/simulation/load_snapshot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rollers: rows }),
      });
      if (!postRes.ok) throw new Error(`Backend: ${postRes.statusText}`);
      const postData = await postRes.json();

      // Fetch back the full snapshot so we have the predictions
      const snapRes = await fetchSnapshot();
      if (snapRes.snapshot_active && snapRes.snapshot) {
        onSnapshotLoaded(snapRes.snapshot.rollers, snapRes.snapshot.timestamp);
        setStatus("ok");
        setMessage(`Snapshot locked: ${snapRes.snapshot.rollers.length} rollers captured at ${new Date(snapRes.snapshot.timestamp).toLocaleTimeString()}`);
      } else {
        throw new Error("Snapshot was not saved by the backend.");
      }
    } catch (err) {
      setStatus("error");
      setMessage(String(err));
    }
  }, [onSnapshotLoaded]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) uploadFile(file);
  }, [uploadFile]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    e.target.value = "";
  }, [uploadFile]);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Camera className="w-3.5 h-3.5 text-amber-400" />
        <span className="text-[10px] font-headline uppercase tracking-[0.2em] text-amber-400">
          Snapshot Mode
        </span>
        {snapshotActive && (
          <span className="px-1.5 py-0.5 rounded text-[9px] font-headline uppercase bg-amber-500/20 border border-amber-500/30 text-amber-400">
            Active
          </span>
        )}
      </div>

      {/* Drop zone */}
      <motion.div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        animate={{ borderColor: dragOver ? "#f59e0b" : "#ffffff20" }}
        className={cn(
          "relative flex flex-col items-center justify-center gap-3 p-6 rounded-xl border-2 border-dashed",
          "cursor-pointer hover:border-amber-500/40 hover:bg-amber-500/5 transition-all",
          dragOver && "border-amber-500/60 bg-amber-500/10"
        )}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".json,.csv"
          className="hidden"
          onChange={handleFileChange}
          id="snapshot-file-input"
        />

        {status === "loading" ? (
          <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
        ) : status === "ok" ? (
          <CheckCircle2 className="w-8 h-8 text-green-400" />
        ) : status === "error" ? (
          <AlertTriangle className="w-8 h-8 text-red-400" />
        ) : (
          <div className="flex items-center gap-2">
            <Upload className="w-6 h-6 text-muted-foreground" />
            <FileJson className="w-6 h-6 text-amber-400/60" />
          </div>
        )}

        <div className="text-center">
          <p className="text-[10px] font-headline uppercase tracking-widest text-muted-foreground">
            {status === "loading" ? "Locking snapshot..." :
             status === "ok"      ? "Snapshot locked" :
             status === "error"   ? "Upload failed" :
             "Drop sensor data file here"}
          </p>
          {status === "idle" && (
            <p className="text-[9px] text-muted-foreground/60 mt-1">
              Accepts .json or .csv · freezes all ML predictions
            </p>
          )}
        </div>
      </motion.div>

      <AnimatePresence>
        {message && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={cn(
              "text-[10px] font-mono leading-relaxed px-3 py-2 rounded-lg border",
              status === "ok"    ? "text-green-400 bg-green-500/10 border-green-500/20" :
              status === "error" ? "text-red-400 bg-red-500/10 border-red-500/20" : ""
            )}
          >
            {message}
          </motion.p>
        )}
      </AnimatePresence>

      {/* File format hint */}
      <details className="group">
        <summary className="text-[9px] font-headline uppercase tracking-widest text-muted-foreground/60 cursor-pointer hover:text-muted-foreground list-none flex items-center gap-1">
          <span className="group-open:rotate-90 transition-transform inline-block">▶</span>
          Expected file format
        </summary>
        <pre className="mt-2 text-[9px] font-mono text-muted-foreground/70 bg-black/30 rounded-lg p-3 overflow-x-auto leading-relaxed">{
`// JSON: array of sensor objects
[
  { "roller_id":"RLR-001", "temperature":465,
    "vibration":0.22, "rpm":120, "load":0.5,
    "wear":0.05, "thermal_stress":0.20,
    "vibration_spike":0 },
  ...
]

// CSV: header row + one row per roller
roller_id,temperature,vibration,rpm,load,wear,thermal_stress,vibration_spike
RLR-001,465,0.22,120,0.5,0.05,0.20,0`
        }</pre>
      </details>
    </div>
  );
}
