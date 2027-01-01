'use client';

import type { Route } from '@/lib/client';
import type { Card, Extra, Forms, MapItem, Mode, Play, Player, ResultView, Skill, Tracking } from '@/lib/types';
import type { ReactNode } from 'react';
import { createContext, useContext } from 'react';

export interface AppState {
  route: Route;
  go: (patch: Partial<Route>, stay?: boolean) => void;
  find: (q: string, mode?: Mode) => void;
  focusSearch: () => void;
  recent: Card[];
  favorites: Card[];
  saved: MapItem[];
  toggleFavorite: (p: Card) => void;
  toggleMap: (m: MapItem) => void;
  modal: (title: string, content: ReactNode) => void;
  close: () => void;
  toast: (s: string) => void;
  openMap: (item: MapItem) => void;
  openPlay: (p: Play) => void;
  openSkill: (s: Skill) => void;
  list: (t: ResultView) => void;
  listType: ResultView;
  refresh: () => void;
  refreshing: boolean;
  progress: number;
  share: () => void;
  about: () => void;
  contrast: boolean;
  setContrast: (b: boolean) => void;
}
export const AppContext = createContext<AppState | null>(null);
export const useApp = () => useContext(AppContext)!;

export interface ProfileState {
  player: Player;
  scores: Play[];
  extra?: Extra;
  track?: Tracking;
  forms: Forms;
  skills: Skill[];
  fetching: boolean;
  tracking: boolean;
  historyLoading: boolean;
  stale: boolean;
  more: boolean;
  error?: string;
  trackError?: string;
  extraError?: string;
  retryScores: () => void;
  retryTrack: () => void;
  retryExtra: () => void;
  analyze: (count?: number) => void;
  analyzing: boolean;
  mapError?: string;
  coverage: number;
}
export const ProfileContext = createContext<ProfileState | null>(null);
export const useProfile = () => useContext(ProfileContext)!;
