import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "NotesMarket — Study. Share. Earn.",
    short_name: "NotesMarket",
    description:
      "AI-powered student notes marketplace. Study, share verified academic PDFs, and earn.",
    start_url: "/",
    scope: "/",
    lang: "en",
    dir: "ltr",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#fafbfd",
    theme_color: "#6d28d9",
    orientation: "portrait",
    categories: ["education", "books", "productivity"],
    prefer_related_applications: false,
    screenshots: [
      {
        src: "/screenshot-mobile.png",
        sizes: "540x960",
        type: "image/png",
        form_factor: "narrow",
        label: "NotesMarket Mobile Experience",
      },
      {
        src: "/screenshot-wide.png",
        sizes: "1280x720",
        type: "image/png",
        form_factor: "wide",
        label: "NotesMarket Desktop Marketplace",
      },
    ],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Explore Notes",
        short_name: "Explore",
        url: "/explore",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Upload Notes",
        short_name: "Upload",
        url: "/upload",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "AI Study Assistant",
        short_name: "AI Study",
        url: "/assistant",
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
