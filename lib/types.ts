export const MODES = { osu: 'osu!', taiko: 'osu!taiko', fruits: 'osu!catch', mania: 'osu!mania' } as const;
export type Mode = keyof typeof MODES;
export type Board = 'performance' | 'score';
export const modeId = (mode: Mode) => Object.keys(MODES).indexOf(mode);
export function isMode(mode: unknown): mode is Mode {
  return typeof mode === 'string' && Object.hasOwn(MODES, mode);
}
export type Section = 'overview' | 'scores' | 'skills' | 'history' | 'maps' | 'medals' | 'details';
export type Screen = 'home' | 'profile' | 'rankings' | 'comparison' | 'favorites';
export type ListType = 'best' | 'recent' | 'pinned' | 'firsts' | 'archive';
export type ResultView = ListType | 'records';
export interface OldScore {
  mapId: number;
  score: number;
  pp: number;
  mods: string[];
  grade: string;
  date: string;
}
export interface PlayerLink {
  id: number;
  name: string;
  country: string;
  rank: number | null;
  pp: number;
}
export interface Row extends PlayerLink {
  plays: number;
  acc: number;
  score: number;
  prior: number | null;
}
export interface Medal {
  id: number;
  name: string;
  date: string;
  info: string;
  image: string;
  group: string;
  percent: number | null;
}
export type DatedCount = [string, number];
export interface Player extends Row {
  mode: Mode;
  online: boolean;
  lastVisit: string;
  supporter: boolean;
  joined: string;
  team: string;
  teamId: number;
  level: number;
  progress: number;
  hours: number;
  countryRank: number | null;
  peak: number | null;
  peakAt: string;
  grades: Record<string, number>;
  playStyle: string[];
  title: string;
  pastNames: string[];
  maxCombo: number;
  followers: number;
  totalHits: number;
  totalScore: number;
  views: number;
  kudosu: number;
  hitCounts: number[];
  rankHistory: number[];
  medals: Medal[];
  medalTotal: number;
  badges: { name: string; image: string; date: string }[];
  daily: { days: number; streak: number; best: number; top10: number; top50: number } | null;
  pools: { name: string; rank: number; rating: number; plays: number; wins: number; provisional: boolean }[];
  mapCount: number | null;
  monthly: DatedCount[];
  watched: DatedCount[];
  captured: number;
  source: 'osu!' | 'hinai';
}
export interface MapItem {
  mapId: number;
  setId: number;
  mode: Mode;
  title: string;
  artist: string;
  version: string;
  creator: string;
  stars: number;
  duration: number;
  status: string;
  nsfw: boolean;
}
export interface PlayedMap extends MapItem {
  plays: number;
}
export interface MapSpecs {
  bpm: number;
  ar: number;
  cs: number;
  od: number;
  hp: number;
  circles: number;
  sliders: number;
  spinners: number;
}
export interface TrainingMap extends MapItem, MapSpecs {
  mods: string[];
  pp: number;
  tags: string[];
}
export interface Play extends MapItem, MapSpecs {
  scoreId: number;
  legacy: boolean;
  date: string;
  acc: number;
  grade: string;
  combo: number;
  mods: string[];
  pp: number | null;
  weight: number | null;
  miss: number;
  rate: number;
  fc: boolean;
  hits: number[];
  sliderTails?: [number, number];
  sliderTicks?: [number, number];
  comboBreaks?: number;
  drumBonus?: number;
  passed: boolean;
  score: number;
  modStars?: number;
  maxPP?: number;
  replay: boolean;
  mapPlays: number;
  passes: number;
  classic: boolean;
  custom: boolean;
}
export interface Trend {
  date: string;
  pp: number;
  rank: number | null;
  acc: number;
  plays: number;
  score: number;
}
export interface Tracking {
  points: Trend[];
  tracked: number;
  local: number;
  scoreRanks: DatedCount[];
  scorePeak: number | null;
  scoreRank: number | null;
  unavailable: boolean;
}
export interface Extra {
  monthly: DatedCount[];
  watched: DatedCount[];
  mapCount: number | null;
  recentCount: number | null;
  most: PlayedMap[];
  recent: Play[];
  firsts: Play[];
  pinned: Play[];
  firstCount: number | null;
  bestCount: number | null;
  pinnedCount: number | null;
}
export interface Form {
  objects: number;
  mode: number;
  jump: number;
  speed: number;
  stream: number;
  burst: number;
  rhythm: number;
  hold: number;
  sliders: number;
  aim: number;
  nps: number;
  peak: number;
  tech: number;
  long: number;
  length: number;
  fastest: number;
  strain: number[];
  distribution: number[];
}
export type Forms = Record<string, Form>;
export interface Page<T> {
  items: T[];
  more: boolean;
  total?: number;
  partial?: boolean;
}
export interface Skill {
  key: string;
  name: string;
  hint: string;
  guide: string;
  value: number | null;
  examples: Play[];
  n: number;
}
export interface Result<T> {
  data: T;
  at: number;
  stale: boolean;
  source?: string;
}
export interface Catalogue {
  maps: number;
  combinations: number;
  modes: Record<number, number>;
}
export interface Breakdown {
  stars: number;
  maxCombo: number;
  hitWindow: number | null;
  estimated: number;
  engine: string;
  parts: { key: string; value: number }[];
}
export interface Forecast {
  pp: number;
  full: number | null;
  stars: number;
  maxCombo: number;
}
export interface Featured {
  player: Player;
  scores: Play[];
  track: Tracking;
  forms: Forms;
}
export type LibraryKey = 'players' | 'maps';
export interface Card extends PlayerLink {
  mode: Mode;
}
export const DAY = 86_400_000;
export const STATS = {
  pp: 'PP',
  rank: 'Мировой ранг',
  acc: 'Точность',
  plays: 'Игры',
  score: 'Рейтинг. счёт',
  sr: 'Ранг по счёту',
};
export type Metric = keyof typeof STATS;
export const SECTIONS: Record<Section, string> = {
  overview: 'Обзор',
  scores: 'Результаты',
  skills: 'Навыки',
  history: 'Прогресс',
  maps: 'Карты',
  medals: 'Достижения',
  details: 'Статистика',
};
export const LISTS: Record<ResultView, string> = {
  best: 'Лучшие',
  recent: 'Недавние',
  records: 'История топов',
  firsts: 'Первые места',
  pinned: 'Закреплённые',
  archive: 'Архив offset!',
};
