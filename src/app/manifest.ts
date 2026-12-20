import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NotesMarket — Study. Share. Earn.",
    short_name: "NotesMarket",
    description:
      "AI-powered student notes marketplace. Study, share verified academic PDFs, and earn.",
    start_url: "/",
    display: "standalone",
    background_color: "#fafbfd",
    theme_color: "#6d28d9",
    orientation: "portrait",
    icons: [
      {
        src: "/icon?size=192",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon?size=512",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
