"use client";

import "./globals.css";
import { Button } from "@/components/ui/button";

/**
 * Last resort, shown when the root layout itself fails. It replaces the whole
 * document, so it cannot know the locale or reach the dictionaries; both
 * languages are written out.
 */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="zh-CN">
      <body>
        <main className="px-(--pad) py-28">
          <h1 className="text-[clamp(38px,5.6vw,80px)]">吧台出了点状况</h1>
          <p lang="en" className="display mt-1 text-2xl font-normal">Something spilled behind the bar</p>
          <p className="mt-6 text-lg">
            再试一次；还不行的话，刷新页面。
            <span lang="en" className="block">Try again. If it keeps happening, refresh the page.</span>
          </p>
          <Button className="mt-8" onClick={reset}>重试 / Try again</Button>
        </main>
      </body>
    </html>
  );
}
