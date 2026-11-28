import type { MetadataRoute } from "next";

/** Served at /manifest.webmanifest. Installing the portal is required for push on iOS. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AFT Portal",
    short_name: "AFT Portal",
    description: "Internal team portal for Aalto Formula Team",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#a40d26",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
