import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "VideoMeet - Video Conferencing",
  description: "A full-stack Zoom-inspired video conferencing assignment built with Next.js, FastAPI, SQLite, WebSockets, and WebRTC.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
