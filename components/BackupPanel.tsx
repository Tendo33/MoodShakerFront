"use client";

import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportDrinks, importDrinks } from "@/lib/client";
import { format, type Dictionary } from "@/lib/dictionaries";
import { cn } from "@/lib/utils";

/** A backup file is a few KB; anything much larger is not one, and is not read. */
const MAX_FILE_BYTES = 1_000_000;

/**
 * Carries this browser's bar to another one. Everything happens in the browser;
 * edit tokens never leave the device in a URL.
 */
export function BackupPanel({ labels: t, mode = "full" }: { labels: Dictionary["backup"]; mode?: "full" | "import" }) {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const say = (text: string, error = false) => setMessage({ text, error });

  function exportFile() {
    const text = exportDrinks();
    if (!text) return say(t.empty, true);
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `moodshaker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(t.exported);
  }

  async function importFile(file: File | undefined) {
    if (!file) return;
    const text = file.size > MAX_FILE_BYTES ? null : await file.text().catch(() => null);
    const result = text === null ? null : importDrinks(text);
    if (!result) say(t.invalid, true);
    else if (!result.ok) say(result.reason === "storage" ? t.storage : t.invalid, true);
    else if (result.added > 0) say(format(t.imported, { n: result.added }));
    else say(result.barAdded > 0 ? t.importedBar : t.importedNone);
  }

  return (
    <div className={mode === "import" ? "contents" : undefined}>
      {mode === "full" && (
        <>
          <h3 className="text-[22px]">{t.title}</h3>
          <p className="mt-1.5 max-w-[34em] text-note">{t.note}</p>
        </>
      )}
      <div className={cn("flex flex-wrap gap-2.5", mode === "full" && "mt-3")}>
        {mode === "full" && (
          <Button variant="quiet" size="sm" onClick={exportFile}>
            <Download aria-hidden />
            {t.export}
          </Button>
        )}
        <Button
          variant="quiet"
          size={mode === "full" ? "sm" : "default"}
          onClick={() => {
            setMessage(null);
            input.current?.click();
          }}
        >
          <Upload aria-hidden />
          {t.import}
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
      <p role={message?.error ? "alert" : "status"} className={cn("mt-2 min-h-7 w-full", mode === "import" && "empty:hidden", message?.error && "font-semibold")}>
        {message?.text}
      </p>
    </div>
  );
}
