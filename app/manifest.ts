import type { MetadataRoute } from "next";
import { en } from "@/lib/dictionaries/en";
import { PAPER } from "@/lib/moods";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: en.meta.siteName,
    short_name: en.meta.siteName,
    description: en.meta.homeDescription,
    start_url: "/",
    display: "standalone",
    background_color: PAPER,
    theme_color: PAPER,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
