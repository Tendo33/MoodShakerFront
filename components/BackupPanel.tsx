"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Download, Upload } from "lucide-react";
import { notice, swap } from "@/lib/motion";
import { Button } from "@/components/action-button";
import { exportDrinks, importDrinks } from "@/lib/client";
import type { Dictionary } from "@/lib/dictionaries";

/** A backup file is a few KB; anything much larger is not one, and is not read. */
const MAX_FILE_BYTES = 1_000_000;

type Message = { text: string; error: boolean };

/**
 * Carries the private drinks of this browser to another one. Everything happens
 * in the browser; edit tokens never leave the device in a URL.
 */
export function BackupPanel({
  labels,
  mode = "full",
}: {
  labels: Dictionary["backup"];
  mode?: "full" | "import";
}) {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<Message | null>(null);

  function exportFile() {
    const text = exportDrinks();
    if (!text) {
      setMessage({ text: labels.empty, error: true });
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `moodshaker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage({ text: labels.exported, error: false });
  }

  async function importFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setMessage({ text: labels.invalid, error: true });
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setMessage({ text: labels.invalid, error: true });
      return;
    }
    const result = importDrinks(text);
    if (!result.ok) {
      setMessage({ text: result.reason === "storage" ? labels.storage : labels.invalid, error: true });
    } else if (result.added > 0) {
      const formatted =
        result.added === 1 && labels.imported === "Added {n} drinks"
          ? "Added 1 drink"
          : labels.imported.replace("{n}", String(result.added));
      setMessage({ text: formatted, error: false });
    } else if (result.barAdded > 0) {
      setMessage({
        text: labels.exported === "Backup saved" ? "Bar data restored" : "已恢复收藏与酒柜记录",
        error: false,
      });
    } else {
      setMessage({ text: labels.importedNone, error: false });
    }
  }

  return (
    <div
      className={
        mode === "import"
          ? "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
          : "flex flex-col gap-3"
      }
    >
      <div className="space-y-1">
        {mode === "full" && <h3 className="label text-[0.9375rem] text-ink">{labels.title}</h3>}
        <p className="measure text-small text-note">{mode === "full" ? labels.note : labels.importHint}</p>
        {mode === "import" && (
          <div className="min-h-5 pt-1">
            <AnimatePresence initial={false} mode="wait">
              {message && (
                <motion.p
                  key={message.text}
                  role={message.error ? "alert" : "status"}
                  {...notice()}
                  className={`text-small ${message.error ? "font-medium text-destructive" : "text-note"}`}
                >
                  {message.text}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2.5">
        {mode === "full" && (
          <Button type="button" variant="secondary" size="lg" onClick={exportFile}>
            <Download className="size-4 text-note" strokeWidth={1.5} aria-hidden />
            {labels.export}
          </Button>
        )}
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => {
            setMessage(null);
            input.current?.click();
          }}
        >
          <Upload className="size-4 text-note" strokeWidth={1.5} aria-hidden />
          {labels.import}
        </Button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void importFile(file);
          }}
        />
      </div>
      {mode === "full" && (
        <p role={message?.error ? "alert" : "status"} className="min-h-6 text-small">
          <AnimatePresence initial={false} mode="wait">
            <motion.span
              key={message?.text ?? "quiet"}
              {...swap()}
              className={`inline-block ${message?.error ? "font-medium text-destructive" : "text-note"}`}
            >
              {message?.text}
            </motion.span>
          </AnimatePresence>
        </p>
      )}
    </div>
  );
}
