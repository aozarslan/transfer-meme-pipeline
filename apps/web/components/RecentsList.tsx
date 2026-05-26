"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Clapperboard, Users, Newspaper } from "lucide-react";
import { getRecents, type RecentEntry } from "@/lib/recents";

const TYPE_ICON: Record<RecentEntry["type"], React.ReactNode> = {
  scenario: <Clapperboard className="w-3 h-3" />,
  character: <Users className="w-3 h-3" />,
  news: <Newspaper className="w-3 h-3" />,
};

export function RecentsList() {
  const [items, setItems] = useState<RecentEntry[]>([]);

  useEffect(() => {
    const reload = () => setItems(getRecents().slice(0, 5));
    reload();
    const handler = () => reload();
    window.addEventListener("recents-changed", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("recents-changed", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="mt-4 px-3">
      <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] mb-2 px-1 flex items-center gap-1.5">
        <Clock className="w-3 h-3" />
        Son
      </div>
      <div className="space-y-0.5">
        {items.map((r, i) => (
          <Link
            key={`${r.type}-${r.id}-${i}`}
            href={
              r.type === "scenario"
                ? `/scenarios/${r.id}`
                : r.type === "character"
                ? `/characters/${r.id}`
                : `/news`
            }
            className="flex items-center gap-2 px-2 py-1.5 rounded-md text-xs text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
            title={r.title}
          >
            <span className="opacity-60">{TYPE_ICON[r.type]}</span>
            <span className="truncate">{r.title}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
