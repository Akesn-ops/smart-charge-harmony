import { createFileRoute } from "@tanstack/react-router";
import { APP_NAME } from "@/lib/brand";
import { THEME_COLOR } from "@/lib/share-meta";

// Served from code so the installed app's name always follows APP_NAME.
export const Route = createFileRoute("/manifest.webmanifest")({
  server: {
    handlers: {
      GET: () =>
        new Response(
          JSON.stringify({
            id: "/",
            name: APP_NAME,
            short_name: APP_NAME,
            description: "Find, book and pay for shared EV charging.",
            start_url: "/app",
            scope: "/",
            display: "standalone",
            orientation: "portrait",
            background_color: "#ffffff",
            theme_color: THEME_COLOR,
            icons: [
              { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
              { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
              {
                src: "/icons/icon-maskable-512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "maskable",
              },
            ],
          }),
          {
            headers: {
              "content-type": "application/manifest+json; charset=utf-8",
              "cache-control": "public, max-age=3600",
            },
          },
        ),
    },
  },
});
