/**
 * API client — FastAPI backend (port 8000) ile konuşur.
 * Next.js rewrite /api/* → localhost:8000.
 */

const API_BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  return res.json();
}

export type Stats = {
  news: { total: number; pending: number };
  scenarios: { total: number; draft: number; approved: number };
  videos: { total: number };
  clubs: number;
  characters: number;
  sources: number;
};

export type NewsItem = {
  id: number;
  title: string;
  content?: string;
  url?: string;
  source: string;
  status: string;
  fetched_at: string;
  detected_clubs?: string[];
};

export type Scene = {
  scene_id: number;
  character: string;
  dialog: string;
  visual_note?: string;
  duration_ms: number;
  emotion?: string;
};

export type ScenarioItem = {
  id: number;
  news_id: number;
  news_title: string;
  title: string;
  template: string;
  duration_seconds: number;
  status: string;
  created_at: string;
  scenes: Scene[];
  model?: string;
  humor_level?: number;
  has_video: boolean;
  caption?: string;
  hashtags?: string[];
};

export type Club = {
  id: number;
  name: string;
  aliases?: string[];
  color_primary?: string;
  color_secondary?: string;
  background_pattern?: string;
  music_theme?: string;
  character_count: number;
};

export type Character = {
  id: number;
  name: string;
  club?: string;
  role?: string;
  personality?: string;
  catchphrases?: string[];
};

export const api = {
  stats: () => request<Stats>("/stats"),

  news: {
    list: (params?: { status?: string; search?: string; limit?: number; offset?: number }) => {
      const q = new URLSearchParams();
      if (params?.status) q.set("status", params.status);
      if (params?.search) q.set("search", params.search);
      if (params?.limit) q.set("limit", String(params.limit));
      if (params?.offset) q.set("offset", String(params.offset));
      return request<{ total: number; items: NewsItem[] }>(`/news?${q}`);
    },
    get: (id: number) => request<NewsItem>(`/news/${id}`),
    ingest: () => request<{ status: string }>(`/news/ingest`, { method: "POST" }),
  },

  scenarios: {
    list: (params?: { status?: string; template?: string; limit?: number; offset?: number }) => {
      const q = new URLSearchParams();
      if (params?.status) q.set("status", params.status);
      if (params?.template) q.set("template", params.template);
      if (params?.limit) q.set("limit", String(params.limit));
      if (params?.offset) q.set("offset", String(params.offset));
      return request<{ total: number; items: ScenarioItem[] }>(`/scenarios?${q}`);
    },
    get: (id: number) => request<ScenarioItem>(`/scenarios/${id}`),
    generate: (news_id: number, template?: string) =>
      request<ScenarioItem>(`/scenarios/generate`, {
        method: "POST",
        body: JSON.stringify({ news_id, template }),
      }),
    updateStatus: (id: number, status: "draft" | "approved" | "rejected" | "produced") =>
      request<ScenarioItem>(`/scenarios/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    render: (id: number) =>
      request<{ status: string }>(`/scenarios/${id}/render`, { method: "POST" }),
    videoUrl: (id: number) => `${API_BASE}/scenarios/${id}/video`,
  },

  clubs: { list: () => request<Club[]>(`/clubs`) },
  characters: {
    list: (club?: string) => {
      const q = club ? `?club=${encodeURIComponent(club)}` : "";
      return request<Character[]>(`/characters${q}`);
    },
  },
};
