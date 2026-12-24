import "./globals.css";
import Script from "next/script";
import type { ReactNode } from "react";
import Gate from "@/components/Gate";
import LiquidGlassEffects from "@/components/LiquidGlassEffects";

export const metadata = { title: "Viwoni" };

const themeInitScript = `try {
  var theme = localStorage.getItem("viwoni_theme");
  var themes = ["glass-dark", "glass-light", "neon-cyber", "gta-vi", "nordic-frost", "emerald-terminal", "minimalist"];
  if (!themes.includes(theme)) theme = localStorage.getItem("viwoni-theme");
  if (themes.includes(theme)) {
    document.documentElement.dataset.theme = theme;
  }
} catch {}`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="glass-dark" suppressHydrationWarning>
      <head>
    <Script id="viwoni-theme-init" strategy="beforeInteractive">
      {themeInitScript}
    </Script>
      </head>
      <body><LiquidGlassEffects /><Gate>{children}</Gate></body>
    </html>
  );
}
