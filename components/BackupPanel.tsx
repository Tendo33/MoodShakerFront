"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { swap } from "@/lib/motion";
import { Button } from "@/components/action-button";
import { exportDrinks, importDrinks } from "@/lib/client";
import type { Dictionary } from "@/lib/dictionaries";

/** A backup file is a few KB; anything much larger is not one, and is not read. */
const MAX_FILE_BYTES = 1_000_000;

type Message = { text: string; error: boolean };

/**
 * Carries the private drinks of this browser to another one. Everything happens
 * here: the file is built and read in the browser, and the edit tokens inside it
 * never go to the server. `import` mode is for a browser that holds nothing yet.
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
      setMessage({ text: labels.imported.replace("{n}", String(result.added)), error: false });
    } else {
      setMessage({ text: labels.importedNone, error: false });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {mode === "full" && <h3 className="label text-lead">{labels.title}</h3>}
      <p className="measure text-note">{mode === "full" ? labels.note : labels.importHint}</p>
      <div className="flex flex-wrap items-center gap-2">
        {mode === "full" && (
          <Button type="button" variant="secondary" onClick={exportFile}>
            {labels.export}
          </Button>
        )}
        <Button type="button" variant="secondary" onClick={() => input.current?.click()}>
          {labels.import}
        </Button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Cleared so the same file can be chosen again after a failed import.
            event.target.value = "";
            void importFile(file);
          }}
        />
      </div>
      {/* The line keeps its place whether or not there is news, and the news
          crosses in rather than replacing the last one in the same frame. */}
      <p role="status" className="min-h-6">
        <AnimatePresence initial={false} mode="wait">
          <motion.span
            key={message?.text ?? "quiet"}
            {...swap()}
            className={`inline-block ${message?.error ? "text-ink" : "text-note"}`}
          >
            {message?.text}
          </motion.span>
        </AnimatePresence>
      </p>
    </div>
  );
}
