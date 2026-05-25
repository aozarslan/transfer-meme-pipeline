import type { Metadata } from "next";
import { Sidebar } from "@/components/Sidebar";
import { ToastProvider } from "@/components/Toast";
import { ShortcutHelp } from "@/components/ShortcutHelp";
import { GlobalShortcuts } from "@/components/GlobalShortcuts";
import "./globals.css";

export const metadata: Metadata = {
  title: "transferhaberleri • Dashboard",
  description: "Türkiye futbol transfer haberlerini AI meme video'larına dönüştüren panel",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>
        <ToastProvider>
          <GlobalShortcuts />
          <ShortcutHelp />
          <Sidebar />
          <main className="ml-64 min-h-screen">
            <div className="max-w-7xl mx-auto px-8 py-8">{children}</div>
          </main>
        </ToastProvider>
      </body>
    </html>
  );
}
