import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { Toaster } from "../components/ui/sonner";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    links: [
      { href: appCss, rel: "stylesheet" },
      { href: "/favicon-monochrome.svg", rel: "icon", type: "image/svg+xml" },
      { href: "/manifest.webmanifest", rel: "manifest" },
      { href: "/icons/apple-touch-icon.png", rel: "apple-touch-icon" },
    ],
    meta: [
      { charSet: "utf-8" },
      {
        content:
          "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content",
        name: "viewport",
      },
      { title: "Soundbard — mesa de som para RPG" },
      { content: "#f8f8f8", name: "theme-color" },
      { content: "Soundbard", name: "application-name" },
      { content: "yes", name: "mobile-web-app-capable" },
      { content: "yes", name: "apple-mobile-web-app-capable" },
      { content: "Soundbard", name: "apple-mobile-web-app-title" },
      { content: "default", name: "apple-mobile-web-app-status-bar-style" },
    ],
  }),
  shellComponent: ({ children }) => (
    <html className="dark" lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Toaster />
        <Scripts />
      </body>
    </html>
  ),
});
