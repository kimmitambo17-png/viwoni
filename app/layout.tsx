import "./globals.css";
import Script from "next/script";
import type { ReactNode } from "react";
import Gate from "@/components/Gate";
import LiquidGlassEffects from "@/components/LiquidGlassEffects";
import { ThemeProvider } from "@/components/ThemeProvider";

export const metadata = {
  title: "Viwoni",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.svg", apple: "/icon.svg" },
};

const themeInitScript = `try {
  var theme = localStorage.getItem("viwoni_theme") || localStorage.getItem("viwoni-theme");
  var themes = ["nothing", "minimal", "glass"];
  if (theme === "minimalist") theme = "nothing";
  if (["glass-dark", "glass-light", "neon-cyber", "gta-vi", "nordic-frost", "emerald-terminal"].includes(theme)) theme = "glass";
  document.documentElement.dataset.theme = themes.includes(theme) ? theme : "nothing";
} catch {}`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="nothing" suppressHydrationWarning>
      <head>
    <Script id="viwoni-theme-init" strategy="beforeInteractive">
      {themeInitScript}
    </Script>
      </head>
      <body><ThemeProvider><LiquidGlassEffects /><Gate>{children}</Gate></ThemeProvider></body>
    </html>
  );
}
