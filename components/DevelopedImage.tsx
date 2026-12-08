"use client";

import Image, { type ImageProps } from "next/image";
import { useCallback, useState } from "react";

/**
 * A photograph that settles softly once loaded, like a print in the developer
 * tray. Checks `node.complete` on ref attachment so cached images arrive with
 * zero blank flash, tracks load state per `src` so retakes develop cleanly,
 * and animates only `opacity` + `scale` (preserving `.specimen` contrast and
 * saturation filters without Safari blur repaint churn).
 */
export function DevelopedImage({
  className = "",
  alt,
  onLoad,
  onError,
  ...props
}: ImageProps) {
  const [loadedSrc, setLoadedSrc] = useState<ImageProps["src"] | null>(null);
  const loaded = loadedSrc === props.src;

  const handleRef = useCallback(
    (node: HTMLImageElement | null) => {
      if (node?.complete && node.naturalWidth > 0) {
        setLoadedSrc(props.src);
      }
    },
    [props.src],
  );

  return (
    <Image
      {...props}
      ref={handleRef}
      alt={alt}
      onLoad={(e) => {
        setLoadedSrc(props.src);
        onLoad?.(e);
      }}
      onError={(e) => {
        setLoadedSrc(props.src);
        onError?.(e);
      }}
      className={`${className} transition-[opacity,scale] duration-[var(--dur-develop)] ease-out motion-reduce:transition-none ${
        loaded ? "opacity-100" : "scale-[0.96] opacity-0"
      }`}
    />
  );
}
