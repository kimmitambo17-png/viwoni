import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Viwoni",
  description: "Your student workspace",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
