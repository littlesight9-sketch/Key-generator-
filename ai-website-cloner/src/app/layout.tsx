import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GetLayers AI — Cinematic AI sites, made easy",
  description:
    "Copy a prompt, paste it into your AI, and launch a site that doesn't look AI-made.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#060606]">{children}</body>
    </html>
  );
}
