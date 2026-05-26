"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Newspaper,
  Clapperboard,
  Users,
  Activity,
  Settings,
  ImageIcon,
  Keyboard,
  TrendingUp,
  ScrollText,
  Mic,
} from "lucide-react";
import clsx from "clsx";
import { RecentsList } from "./RecentsList";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, hint: "g h" },
  { href: "/news", label: "Haberler", icon: Newspaper, hint: "g n" },
  { href: "/scenarios", label: "Senaryolar", icon: Clapperboard, hint: "g s" },
  { href: "/trends", label: "Trendler", icon: TrendingUp, hint: "g t" },
  { href: "/clubs", label: "Kulüpler", icon: Users, hint: "g c" },
  { href: "/assets", label: "Galeri", icon: ImageIcon, hint: "g a" },
  { href: "/voices", label: "Sesler", icon: Mic, hint: "g v" },
  { href: "/logs", label: "Loglar", icon: ScrollText, hint: "g l" },
  { href: "/settings", label: "Ayarlar", icon: Settings, hint: "g ," },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex fixed left-0 top-0 h-screen w-64 bg-[var(--color-surface)] border-r border-[var(--color-border)] flex-col">
      {/* Logo */}
      <div className="px-6 py-7 border-b border-[var(--color-border)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] flex items-center justify-center">
            <Activity className="w-5 h-5 text-black" />
          </div>
          <div>
            <div className="font-bold text-lg leading-tight">transfer</div>
            <div className="text-xs text-[var(--color-text-muted)] -mt-0.5">haberleri</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV.map((item) => {
          const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                "group flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors",
                active
                  ? "bg-[var(--color-surface-2)] text-[var(--color-accent)]"
                  : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
              )}
            >
              <Icon className="w-5 h-5" />
              <span className="flex-1">{item.label}</span>
              <span className="opacity-0 group-hover:opacity-100 text-[10px] font-mono text-[var(--color-text-muted)] transition-opacity">
                {item.hint}
              </span>
            </Link>
          );
        })}

        {/* Recently viewed */}
        <RecentsList />
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-[var(--color-border)] space-y-3">
        <button
          onClick={() => {
            // ? tuşu basımını simüle et
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "?", shiftKey: true }));
          }}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg hover:bg-[var(--color-surface-2)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] text-xs"
          title="Klavye kısayolları"
        >
          <span className="flex items-center gap-2">
            <Keyboard className="w-3.5 h-3.5" />
            Kısayollar
          </span>
          <kbd className="px-1.5 py-0.5 font-mono font-bold bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded text-[10px]">
            ?
          </kbd>
        </button>
        <div className="flex items-center justify-between">
          <div className="text-xs text-[var(--color-text-muted)]">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-[var(--color-success)] rounded-full pulse-dot" />
              v0.1.0 dev
            </div>
          </div>
          <ThemeToggle compact />
        </div>
      </div>
    </aside>
  );
}
