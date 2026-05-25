"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Newspaper,
  Clapperboard,
  Users,
  Settings,
  ImageIcon,
  TrendingUp,
  Menu,
  X,
  Activity,
} from "lucide-react";
import clsx from "clsx";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/news", label: "Haberler", icon: Newspaper },
  { href: "/scenarios", label: "Senaryolar", icon: Clapperboard },
  { href: "/trends", label: "Trendler", icon: TrendingUp },
  { href: "/clubs", label: "Kulüpler", icon: Users },
  { href: "/assets", label: "Galeri", icon: ImageIcon },
  { href: "/settings", label: "Ayarlar", icon: Settings },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Sayfa değişince menü kapansın
  useEffect(() => { setOpen(false); }, [pathname]);

  // Esc ile kapansın
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Body scroll kilidi
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const active = NAV.find((n) => pathname === n.href || (n.href !== "/" && pathname.startsWith(n.href)));

  return (
    <>
      {/* Top bar — sadece mobilde */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-40 bg-[var(--color-surface)] border-b border-[var(--color-border)] h-14 flex items-center justify-between px-4">
        <button
          onClick={() => setOpen(true)}
          className="p-2 -ml-2 rounded-lg hover:bg-[var(--color-surface-2)]"
          aria-label="Menüyü aç"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] flex items-center justify-center">
            <Activity className="w-3.5 h-3.5 text-black" />
          </div>
          <span className="font-bold text-sm">
            {active ? active.label : "transferhaberleri"}
          </span>
        </div>
        <div className="w-9" />
      </header>

      {/* Tam ekran drawer */}
      {open && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="absolute left-0 top-0 bottom-0 w-72 bg-[var(--color-surface)] border-r border-[var(--color-border)] animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] flex items-center justify-center">
                  <Activity className="w-5 h-5 text-black" />
                </div>
                <div>
                  <div className="font-bold text-lg leading-tight">transfer</div>
                  <div className="text-xs text-[var(--color-text-muted)] -mt-0.5">haberleri</div>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--color-surface-2)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="px-3 py-4 space-y-1">
              {NAV.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={clsx(
                      "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium",
                      isActive
                        ? "bg-[var(--color-surface-2)] text-[var(--color-accent)]"
                        : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
                    )}
                  >
                    <Icon className="w-5 h-5" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
