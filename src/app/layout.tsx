import type { Metadata } from "next";
import SecurityClientGuard from "@/components/SecurityClientGuard";
import "./globals.css";

export const metadata: Metadata = {
  title: "匿名角落 Anonymous Corner",
  description: "安靜傾聽每一份無法署名的心情。",
};

const THEME_INIT_SCRIPT = `
(function(){
  try {
    var t = localStorage.getItem('ac-theme') || 'system';
    var d = t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    if (d) { root.classList.add('dark'); root.style.colorScheme = 'dark'; }
    else { root.classList.remove('dark'); root.style.colorScheme = 'light'; }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100 antialiased transition-colors duration-200">
        <SecurityClientGuard />
        {children}
      </body>
    </html>
  );
}
