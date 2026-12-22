"use client";

import Image, { getImageProps } from "next/image";
import { useState } from "react";
import { preload } from "react-dom";
import { cutoutUrl } from "@/lib/cutout";
import { cn } from "@/lib/utils";

/** Fetches a glass before it is shown, at the size it will be shown. */
export function preloadGlass(src: string, sizes: string) {
  const { props } = getImageProps({ src: cutoutUrl(src), alt: "", fill: true, sizes, quality: 90 });
  preload(props.src, { as: "image", imageSrcSet: props.srcSet, imageSizes: props.sizes });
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
  sizes: string;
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
  const mask = backed && !whole ? `url("${getImageProps({ src: cut, alt: "", width: 640, height: 960 }).props.src}")` : null;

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
        src={shown}
        alt={alt}
        fill
        sizes={sizes}
        quality={90}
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
