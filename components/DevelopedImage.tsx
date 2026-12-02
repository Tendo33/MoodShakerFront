"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

/**
 * A photograph that comes up once it has loaded, like a print in the tray. Used
 * where the picture arrives after the page does: a drink's own page, a minute
 * after its recipe. The opacity sits on the image, which carries the multiply
 * blend itself, so the fade never shows the white backdrop as a square.
 */
export function DevelopedImage({ className = "", alt, ...props }: ImageProps) {
  const [loaded, setLoaded] = useState(false);
  return (
    <Image
      {...props}
      alt={alt}
      onLoad={() => setLoaded(true)}
      // A picture that fails must not stay invisible: show whatever the browser shows.
      onError={() => setLoaded(true)}
      // A print in the developer: it arrives soft, a little over-exposed and a
      // touch large, and settles sharp. The filter is named in the transition
      // list so blur and exposure ease on the develop clock with the fade.
      className={`${className} transition-[opacity,scale,filter] duration-[var(--dur-develop)] ease-out motion-reduce:transition-none ${
        loaded ? "scale-100 opacity-100 blur-0 brightness-100" : "scale-[1.03] opacity-0 blur-[10px] brightness-110"
      }`}
    />
  );
}
