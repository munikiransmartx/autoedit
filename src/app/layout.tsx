import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AutoEdit — AI Video Editor",
  description: "AI-driven autonomous video editing with chapters, Whisper transcription, and Gemini intelligence",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-zinc-950 antialiased">{children}</body>
    </html>
  );
}
