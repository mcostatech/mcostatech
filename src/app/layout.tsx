import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { themeStorageKey } from "../lib/theme";
import "@fontsource-variable/space-grotesk";
import "../styles/variables.css";
import "../styles/base.css";
import "../styles/layout.css";
import "../styles/components.css";
import "../styles/sections.css";

export const metadata: Metadata = {
  title: { default: "MCosta Tech", template: "%s | MCosta Tech" },
  icons: { icon: { url: "/assets/favicon.svg", type: "image/svg+xml" } },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8fc" },
    { media: "(prefers-color-scheme: dark)", color: "#020817" },
  ],
};

// A escolha manual precisa ser aplicada antes de o navegador pintar a página.
const initializeTheme = `
  try {
    const theme = localStorage.getItem(${JSON.stringify(themeStorageKey)});
    if (theme === "dark" || theme === "light") {
      document.documentElement.dataset.theme = theme;
    }
  } catch {}
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: initializeTheme }} />
        <noscript>
          <style>{`
            .theme-toggle, .nav-toggle { display: none; }
            @media (width < 960px) {
              .mobile-nav[data-open="false"] {
                position: static;
                opacity: 1;
                visibility: visible;
                transform: none;
                pointer-events: auto;
              }
            }
          `}</style>
        </noscript>
      </head>
      <body>{children}</body>
    </html>
  );
}
