/**
 * Son görüntülenen senaryo/karakter takibi — localStorage tabanlı.
 */

const KEY = "transferhaberleri:recents:v1";
const MAX = 8;

export type RecentEntry = {
  type: "scenario" | "character" | "news";
  id: number;
  title: string;
  at: number; // timestamp
};

function read(): RecentEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function write(items: RecentEntry[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {/* ignore quota errors */}
}

export function addRecent(entry: Omit<RecentEntry, "at">) {
  const items = read();
  const filtered = items.filter((i) => !(i.type === entry.type && i.id === entry.id));
  const next = [{ ...entry, at: Date.now() }, ...filtered].slice(0, MAX);
  write(next);
  // Trigger storage event manually (same-tab listeners)
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("recents-changed"));
  }
}

export function getRecents(type?: RecentEntry["type"]): RecentEntry[] {
  const items = read();
  if (type) return items.filter((i) => i.type === type);
  return items;
}

export function clearRecents() {
  write([]);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("recents-changed"));
  }
}
