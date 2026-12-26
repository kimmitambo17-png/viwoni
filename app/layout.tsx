import "./globals.css";
import type { ReactNode } from "react";
import type { Viewport } from "next";
import Gate from "@/components/Gate";
import LiquidGlassEffects from "@/components/LiquidGlassEffects";
import { ThemeProvider } from "@/components/ThemeProvider";

export const metadata = {
  title: "Viwoni",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="nothing" suppressHydrationWarning>
      <body><ThemeProvider><LiquidGlassEffects /><Gate>{children}</Gate></ThemeProvider></body>
    </html>
  );
}
