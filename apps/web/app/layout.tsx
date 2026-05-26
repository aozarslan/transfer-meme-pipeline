import type { Metadata } from "next";
import { Sidebar } from "@/components/Sidebar";
import { MobileNav } from "@/components/MobileNav";
import { ToastProvider } from "@/components/Toast";
import { ShortcutHelp } from "@/components/ShortcutHelp";
import { GlobalShortcuts } from "@/components/GlobalShortcuts";
import { CommandPalette } from "@/components/CommandPalette";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import "./globals.css";

export const metadata: Metadata = {
  title: "transferhaberleri • Dashboard",
  description: "Türkiye futbol transfer haberlerini AI meme video'larına dönüştüren panel",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>
        <ToastProvider>
          <GlobalShortcuts />
          <ShortcutHelp />
          <CommandPalette />
          <Sidebar />
          <MobileNav />
          <main className="md:ml-64 min-h-screen pt-14 md:pt-0">
            <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 md:py-8">
              <ErrorBoundary>{children}</ErrorBoundary>
            </div>
          </main>
        </ToastProvider>
      </body>
    </html>
  );
}
