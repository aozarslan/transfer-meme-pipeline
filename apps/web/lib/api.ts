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
  is_transfer?: boolean;
  viral_score?: number;
  summary?: string;
  tags?: string[];
};

export type TagStat = { key: string; label: string; count: number };

export type TrendsResponse = {
  window_hours: number;
  total_news: number;
  characters: Array<{
    id: number; name: string; club: string | null;
    count: number; avg_score: number | null; heat: number;
  }>;
  clubs: Array<{
    id: number; name: string; aliases: string[];
    count: number; avg_score: number | null; heat: number;
  }>;
  tags: Array<{
    key: string; label: string;
    count: number; avg_score: number | null; heat: number;
  }>;
};

export type RenderQueueStatus = {
  running: boolean;
  total: number;
  completed: number;
  current_id: number | null;
  errors: { id: number; error: string }[];
};

export type Scene = {
  scene_id: number;
  character: string;
  dialog: string;
  visual_note?: string;
  duration_ms: number;
  emotion?: string;
  gesture?: string;
  // HIKAYE şablonu için ek alanlar
  language?: string;       // "tr"|"en"|"pt"|"ar"|...
  subtitle_tr?: string;    // yabancı dilse Türkçe altyazı
  location?: string;       // "ofis"|"havaalani"|"ucak"|...
  action?: string;         // "telefonda"|"yuruyor"|"para_sayiyor"|...
  prop?: string;           // "para_destesi"|"telefon"|"valiz"|...
  camera?: string;         // "wide"|"medium"|"close"|"tracking"
};

export const EMOTIONS = [
  "dramatik", "alaycı", "hüzünlü", "hararetli",
  "sakin", "şaşkın", "sinirli", "tutkulu",
] as const;

export const GESTURES = [
  "nod", "shake", "point", "shrug",
  "raise-fist", "facepalm", "laugh",
] as const;

export const TEMPLATES = [
  { value: "breaking_news", label: "Breaking News" },
  { value: "kulup_toplantisi", label: "Kulüp Toplantısı" },
  { value: "ic_ses", label: "İç Ses" },
  { value: "taraftar_reaksiyon", label: "Taraftar Reaksiyon" },
  { value: "part_serisi", label: "Part Serisi" },
  { value: "hikaye", label: "🎬 Hikaye (Mini Film)" },
] as const;

export type ScenarioItem = {
  id: number;
  news_id: number;
  news_title: string;
  news_tags?: string[];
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
  notes?: string;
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

export type MouthBox = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type Character = {
  id: number;
  name: string;
  club?: string;
  role?: string;
  personality?: string;
  catchphrases?: string[];
  visual_features?: string;
  has_image?: boolean;
  image_url?: string;
  mouth_box?: MouthBox;
  is_active?: boolean;
  era?: "guncel" | "efsane" | "eski" | null;
  notes?: string;
};

export const api = {
  stats: () => request<Stats>("/stats"),

  news: {
    list: (params?: {
      status?: string; search?: string; tag?: string;
      sort?: "recent" | "score"; only_transfers?: boolean;
      limit?: number; offset?: number;
    }) => {
      const q = new URLSearchParams();
      if (params?.status) q.set("status", params.status);
      if (params?.search) q.set("search", params.search);
      if (params?.tag) q.set("tag", params.tag);
      if (params?.sort) q.set("sort", params.sort);
      if (params?.only_transfers) q.set("only_transfers", "true");
      if (params?.limit) q.set("limit", String(params.limit));
      if (params?.offset) q.set("offset", String(params.offset));
      return request<{ total: number; items: NewsItem[] }>(`/news?${q}`);
    },
    get: (id: number) => request<NewsItem>(`/news/${id}`),
    ingest: () => request<{ status: string }>(`/news/ingest`, { method: "POST" }),
    score: (id: number) => request<NewsItem>(`/news/${id}/score`, { method: "POST" }),
    scoreAll: (limit = 20) =>
      request<{ status: string; limit: number }>(`/news/score-all?limit=${limit}`, { method: "POST" }),
    tagStats: () =>
      request<{ tags: TagStat[]; untagged: number }>(`/news/tags/stats`),
    bulk: (ids: number[], action: "ignore" | "score" | "delete") =>
      request<{ affected: number; skipped: number; queued: number }>(`/news/bulk`, {
        method: "POST",
        body: JSON.stringify({ ids, action }),
      }),
    dedupAnalysis: (threshold = 0.6, lookbackDays = 7) =>
      request<{
        scanned: number;
        threshold: number;
        lookback_days: number;
        pairs: Array<{
          a: { id: number; title: string; source: string; at: string };
          b: { id: number; title: string; source: string; at: string };
          similarity: number;
        }>;
      }>(`/news/dedup-analysis?threshold=${threshold}&lookback_days=${lookbackDays}`),
  },

  renderQueue: {
    start: () => request<{ status: string; total?: number }>(`/render-queue`, { method: "POST" }),
    status: () => request<RenderQueueStatus>(`/render-queue/status`),
  },

  autoPipeline: {
    start: (params?: { score_limit?: number; min_score?: number; max_scenarios?: number }) => {
      const q = new URLSearchParams();
      if (params?.score_limit) q.set("score_limit", String(params.score_limit));
      if (params?.min_score) q.set("min_score", String(params.min_score));
      if (params?.max_scenarios) q.set("max_scenarios", String(params.max_scenarios));
      return request<{ status: string }>(`/auto-pipeline?${q}`, { method: "POST" });
    },
    status: () => request<{
      running: boolean;
      stage: string | null;
      ingested: number;
      scored: number;
      generated: number;
      errors: string[];
    }>(`/auto-pipeline/status`),
  },

  activity: () => request<Array<{
    type: string;
    timestamp: string;
    title: string;
    extra: string;
    link: string;
    icon: string;
  }>>(`/activity`),

  trends: (windowHours = 48) =>
    request<TrendsResponse>(`/trends?window_hours=${windowHours}`),

  analytics: {
    summary: () => request<{
      news_24h: number; news_7d: number;
      scenarios_24h: number; scenarios_7d: number;
      scored_24h: number; avg_viral_score: number;
      active_characters: number;
    }>(`/analytics/summary`),
    performance: (days = 7) =>
      request<{
        days: number;
        render: {
          total: number; success: number; errors: number;
          success_rate: number; avg_duration_s: number; total_render_minutes: number;
          slowest: Array<{ id: number; target_id: number | null; duration_s: number; created_at: string | null }>;
        };
        scenario_generation: {
          total: number; success: number; errors: number; avg_duration_s: number;
        };
        errors_by_kind: Array<{ kind: string; count: number }>;
      }>(`/analytics/performance?days=${days}`),
    newsInflow: (hours = 48) =>
      request<{ hours: number; series: Array<{ hour: string; count: number }> }>(
        `/analytics/news-inflow?hours=${hours}`
      ),
    clubDistribution: (days = 30) =>
      request<{
        days: number; total_news: number;
        buckets: Array<{ club: string; color: string; count: number }>;
      }>(`/analytics/club-distribution?days=${days}`),
    characterUsage: (limit = 15) =>
      request<{
        total_scenarios: number;
        characters: Array<{ name: string; count: number; id: number | null; is_active: boolean; era: string | null }>;
      }>(`/analytics/character-usage?limit=${limit}`),
    scenarioTemplates: () =>
      request<{ buckets: Array<{ template: string; count: number }> }>(`/analytics/scenario-templates`),
  },

  runLogs: {
    list: (params?: { kind?: string; status?: string; limit?: number }) => {
      const q = new URLSearchParams();
      if (params?.kind) q.set("kind", params.kind);
      if (params?.status) q.set("status", params.status);
      if (params?.limit) q.set("limit", String(params.limit));
      return request<{
        total: number;
        items: Array<{
          id: number; kind: string; status: string;
          target_type: string | null; target_id: number | null;
          message: string | null; duration_ms: number | null;
          created_at: string | null;
        }>;
      }>(`/run-logs?${q}`);
    },
    summary: (hours = 24) =>
      request<{
        hours: number; total_ok: number; total_errors: number;
        by_kind: Array<{ kind: string; ok: number; error: number; other: number }>;
      }>(`/run-logs/summary?hours=${hours}`),
  },

  voices: () => request<{
    total: number;
    by_provider: { edge: number; openai: number };
    edge_languages: string[];
    openai_voices: string[];
    profiles: Array<{
      character: string;
      character_id: number | null;
      provider: "edge" | "openai";
      voice: string;
      rate: string;
      pitch: string;
      volume: string;
      instructions: string | null;
    }>;
  }>(`/voices`),

  health: () => request<{
    overall: "ok" | "warning" | "error";
    errors: number;
    warnings: number;
    uptime_s: number;
    checks: Array<{
      name: string;
      status: "ok" | "warning" | "error";
      detail: string;
    }>;
  }>(`/health`),

  settings: {
    get: () => request<{
      environment: string;
      humor_level: number;
      openai_model: string;
      openai_model_fallback: string;
      has_openai: boolean;
      has_anthropic: boolean;
      has_elevenlabs: boolean;
      has_flux: boolean;
      has_twitter: boolean;
      elevenlabs_model: string;
      log_level: string;
    }>(`/settings`),
    update: (patch: { humor_level?: number }) =>
      request<{ humor_level: number }>(`/settings`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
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
    multiShot: (news_id: number, templates?: string[]) =>
      request<{ scenarios: ScenarioItem[]; errors: string[]; total: number }>(
        `/scenarios/multi-shot`,
        { method: "POST", body: JSON.stringify({ news_id, templates }) }
      ),
    updateStatus: (id: number, status: "draft" | "approved" | "rejected" | "produced") =>
      request<ScenarioItem>(`/scenarios/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    update: (id: number, patch: { title?: string; scenes?: Scene[]; duration_seconds?: number; notes?: string }) =>
      request<ScenarioItem>(`/scenarios/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    createManual: (data: { news_id: number; template?: string; title?: string; scenes?: Scene[] }) =>
      request<ScenarioItem>(`/scenarios`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    render: (id: number) =>
      request<{ status: string }>(`/scenarios/${id}/render`, { method: "POST" }),
    remix: (id: number, template: string) =>
      request<ScenarioItem>(`/scenarios/${id}/remix`, {
        method: "POST",
        body: JSON.stringify({ template }),
      }),
    bulk: (ids: number[], action: "approve" | "reject" | "draft" | "delete") =>
      request<{ affected: number; skipped: number }>(`/scenarios/bulk`, {
        method: "POST",
        body: JSON.stringify({ ids, action }),
      }),
    bulkDownloadUrl: (ids: number[]) =>
      `${API_BASE}/scenarios/bulk-download?ids=${ids.join(",")}`,
    exportUrl: (id: number) => `${API_BASE}/scenarios/${id}/export`,
    listExportUrl: (format: "csv" | "json" = "csv") =>
      `${API_BASE}/scenarios/list-export?format=${format}`,
    regenScene: (id: number, sceneIdx: number, hint?: string) =>
      request<{ scene: Scene; scene_idx: number }>(
        `/scenarios/${id}/scenes/${sceneIdx}/regenerate`,
        { method: "POST", body: JSON.stringify({ hint: hint || null }) }
      ),
    videoUrl: (id: number) => `${API_BASE}/scenarios/${id}/video`,
    thumbnailUrl: (id: number) => `${API_BASE}/scenarios/${id}/thumbnail`,
    sceneAudioUrl: (id: number, sceneIdx: number) =>
      `${API_BASE}/scenarios/${id}/scenes/${sceneIdx}/audio`,
    sceneThumbnailUrl: (id: number, sceneIdx: number) =>
      `${API_BASE}/scenarios/${id}/scenes/${sceneIdx}/thumbnail`,
  },

  clubs: { list: () => request<Club[]>(`/clubs`) },
  characters: {
    list: (club?: string) => {
      const q = club ? `?club=${encodeURIComponent(club)}` : "";
      return request<Character[]>(`/characters${q}`);
    },
    relationships: (limit = 15) =>
      request<{
        total_scenarios: number;
        pairs: Array<{
          a: string; b: string;
          a_id: number | null; b_id: number | null;
          a_club: string | null; b_club: string | null;
          count: number; same_club: boolean;
        }>;
        solo: Array<{ name: string; id: number | null; club: string | null; count: number }>;
      }>(`/characters/relationships?limit=${limit}`),
    get: (id: number) => request<Character>(`/characters/${id}`),
    update: (id: number, patch: {
      mouth_box?: MouthBox;
      visual_features?: string;
      personality?: string;
      catchphrases?: string[];
      is_active?: boolean;
      era?: string;
      notes?: string;
    }) =>
      request<Character>(`/characters/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    create: (data: {
      name: string;
      club_name?: string;
      role?: string;
      personality?: string;
      catchphrases?: string[];
      visual_features?: string;
      era?: string;
      auto_generate_image?: boolean;
    }) =>
      request<Character>(`/characters`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    suggest: (days = 14) =>
      request<{
        total_scanned_news: number;
        total_persons_extracted: number;
        suggestions: Array<{ name: string; mentions: number }>;
      }>(`/characters/suggest?days=${days}`, { method: "POST" }),
    generateImage: (id: number) =>
      request<Character>(`/characters/${id}/generate`, { method: "POST" }),
    detectFaceParts: (id: number) =>
      request<Character>(`/characters/${id}/detect-face-parts`, { method: "POST" }),
    detectMouth: (id: number) =>
      request<Character>(`/characters/${id}/detect-mouth`, { method: "POST" }),
    generateMissing: () =>
      request<{ status: string; total?: number }>(`/character-batch/generate-missing`, { method: "POST" }),
    batchStatus: () =>
      request<{ running: boolean; total: number; completed: number; current_name: string | null; errors: { name: string; error: string }[] }>(`/character-batch/generate-status`),
    uploadImage: async (id: number, file: File): Promise<Character> => {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/characters/${id}/image`, {
        method: "POST",
        body: fd,
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Upload ${res.status}: ${await res.text()}`);
      return res.json();
    },
    deleteImage: (id: number) =>
      request<Character>(`/characters/${id}/image`, { method: "DELETE" }),
    imageUrl: (id: number) => `/api/characters/${id}/image`,
    voicePreviewUrl: (id: number) => `/api/characters/${id}/voice-preview`,
    sceneHistory: (id: number, limit = 20) =>
      request<{
        character: string;
        total_appearances: number;
        scenarios: Array<{
          scenario_id: number;
          title: string;
          template: string;
          status: string;
          created_at: string | null;
          scenes: Array<{
            scene_id: number;
            dialog: string;
            location: string | null;
            emotion: string | null;
          }>;
        }>;
      }>(`/characters/${id}/scene-history?limit=${limit}`),
  },
};
