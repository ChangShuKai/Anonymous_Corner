import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "匿名角落 Anonymous Corner",
  description: "安全、真誠、受保護的匿名投稿與心事傾訴空間。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
