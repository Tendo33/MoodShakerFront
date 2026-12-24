"use client";

import Image from "next/image";
import { useState } from "react";
import { preload } from "react-dom";
import { cutoutUrl, fullSizeUrl } from "@/lib/cutout";
import { cn } from "@/lib/utils";

/** Fetches a large glass before it is shown. */
export function preloadGlass(src: string) {
  preload(fullSizeUrl(cutoutUrl(src)), { as: "image" });
}

/** Settles once a large glass can be painted at once, or is not worth waiting for any longer. Never rejects. */
export async function glassReady(src: string): Promise<void> {
  const image = new window.Image();
  image.src = fullSizeUrl(cutoutUrl(src));
  await Promise.race([image.decode().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, 6_000))]);
}

/**
 * A drink's photograph as a glass standing in the room: cut out, on nothing, its
 * foot on the bottom edge of the box it is given. A photograph without a cut-out
 * (made before there were any) is multiplied onto the colour behind it instead.
 */
export function Glass({
  src,
  alt,
  sizes,
  priority = false,
  backed = false,
  onLost,
  className,
}: {
  src: string;
  alt: string;
  /** For a small glass, as in `next/image`. Without it the glass is large and loads at its full size. */
  sizes?: string;
  priority?: boolean;
  /** Lays the room's colour behind the glass, so words behind it do not show through. */
  backed?: boolean;
  /** Neither the cut-out nor the photograph could be loaded. */
  onLost?: () => void;
  className?: string;
}) {
  const [missing, setMissing] = useState<string[]>([]);
  const cut = cutoutUrl(src);
  const whole = missing.includes(cut);
  const shown = whole ? src : cut;
  const lose = () => {
    setMissing((before) => (before.includes(shown) ? before : [...before, shown]));
    if (whole) onLost?.();
  };
  // Same origin through the optimizer: a mask from another origin would need CORS headers.
  const mask = backed && !whole ? `url("${fullSizeUrl(cut)}")` : null;

  if (missing.includes(src)) return null;
  return (
    <span className={cn("relative block size-full", className)}>
      {mask &&
        [1, 0.9].map((opacity) => (
          <span
            key={opacity}
            aria-hidden
            className="absolute inset-0 bg-field"
            style={{ opacity, mask: `${mask} 50% 100% / contain no-repeat` }}
          />
        ))}
      <Image
        key={shown}
        src={sizes ? shown : fullSizeUrl(shown)}
        alt={alt}
        fill
        sizes={sizes}
        unoptimized={!sizes}
        quality={100}
        priority={priority}
        className={cn("object-contain object-bottom", whole && "mix-blend-multiply")}
        onError={lose}
        // An error before hydration fires no event React can hear.
        ref={(image) => {
          if (image?.complete && image.naturalWidth === 0) lose();
        }}
      />
    </span>
  );
}
