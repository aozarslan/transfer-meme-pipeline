/**
 * Senaryo JSON tipleri. Python tarafındaki shared/db/models.py Scenario
 * tablosundaki `scenes` JSON alanıyla uyumlu olmalı.
 */

export type Scene = {
  scene_id: number;
  character: string;
  dialog: string;
  visual_note?: string;
  duration_ms: number;
  emotion?: string;
};

export type ScenarioProps = {
  title: string;
  hook?: string;
  duration_seconds: number;
  scenes: Scene[];
  caption?: string;
  hashtags?: string[];
  /** Hangi kulüp arka fonu (besiktas, fenerbahce, galatasaray, trabzonspor) */
  club_slug?: string;
  /** Kulübün ana ve ikincil renkleri (caption styling için) */
  color_primary?: string;
  color_secondary?: string;
};
