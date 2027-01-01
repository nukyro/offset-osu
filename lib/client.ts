'use client';
import { locale, language, translate } from './i18n';
import { useEffect, useState, useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import {
  isMode,
  LISTS,
  SECTIONS,
  type ResultView,
  type Section,
  type Mode,
  type Result,
  type Screen,
  type PlayerLink,
  type MapItem,
  type Card,
} from './types';

export const number = (n: number, digits = 0) => {
  const formatted = new Intl.NumberFormat(locale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: 'always',
  }).format(n);
  return language() === 'ru' ? formatted.replace(',', '.') : formatted;
};
export const ranked = (n: number | null) => (n ? '#' + number(n) : '—');
export const pct = (n: number) => number(n, 2) + '%';
export const duration = (s: number) => Math.floor(s / 60) + ':' + ('0' + Math.round(s % 60)).slice(-2);
export const shortDate = (d: string | number, year = true) =>
  !d
    ? '—'
    : new Date(d)
        .toLocaleDateString(locale(), {
          day: 'numeric',
          month: 'short',
          year: year ? 'numeric' : undefined,
          timeZone: 'UTC',
        })
        .replace(/\.| г\./g, '')
        .replace(/ г$/, '');
export const calendar = (d: string | number) =>
  !d
    ? '—'
    : new Date(d)
        .toLocaleString(locale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
        .replace(' г.', '');
export const stamp = (d: string | number) =>
  !d
    ? '—'
    : new Date(d).toLocaleString(locale(), {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
      }) + ' UTC';
export const region = (code: string) => {
  try {
    return new Intl.DisplayNames([locale()], { type: 'region' }).of(code) || code;
  } catch {
    return code || '—';
  }
};
export function playerRef(p: PlayerLink & { mode: Mode }): Card {
  return { id: p.id, mode: p.mode, name: p.name, country: p.country, pp: p.pp, rank: p.rank };
}
export const mapURL = (m: MapItem) => 'https://osu.ppy.sh/beatmaps/' + m.mapId;
export const playerURL = (id: number, mode: Mode) => 'https://osu.ppy.sh/users/' + id + '/' + mode;
export const thumb = (setId: number) => 'https://assets.ppy.sh/beatmaps/' + setId + '/covers/card.jpg';
export function validQuery(query: string): string {
  const q = query.trim().replace(/^https?:\/\/osu\.ppy\.sh\/(?:users|u)\/([^/?#]+).*$/i, '$1');
  try {
    return decodeURIComponent(q).trim();
  } catch {
    return q;
  }
}
export function validPlayerName(value: string) {
  return /^@?[a-zA-Z0-9 \[\]_-]{1,32}$/.test(value) && !!value.replace(/^@/, '').trim();
}
export const namedPlayer = (name: string) => (/^\d+$/.test(name) ? '@' + name : name);
export const normalizePlayer = (value: string) =>
  value
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/^@(?=.*[a-z])/, '');
export function download(file: string, body: string, mime = 'application/json') {
  const blob = new Blob([body], { type: mime + ';charset=utf-8' });
  const link = document.createElement('a');
  link.download = file;
  link.href = URL.createObjectURL(blob);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function csv(file: string, rows: (number | string | null)[][]) {
  const cell = (value: string | number | null) => {
    let v = String(value ?? '');
    if (typeof value === 'string' && /^\s*[=+@-]/.test(v)) v = "'" + v;
    return '"' + v.replaceAll('"', '""') + '"';
  };
  download(file, '\ufeff' + rows.map((row) => row.map(cell).join(';')).join('\r\n'), 'text/csv');
}
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    try {
      temp.focus();
      temp.select();
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      temp.remove();
    }
  }
}
type Param = string | number | undefined | null;
export function path(part: string, params: Record<string, Param> = {}) {
  const search = new URLSearchParams({ part });
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
  return '/api/data?' + search;
}
export async function request<T>(url: string, signal?: AbortSignal): Promise<Result<T>> {
  const res = await fetch(url, { signal, cache: 'no-store' });
  let json;
  try {
    json = (await res.json()) as Result<T> & { error?: string };
  } catch {
    throw Error('Сервис сейчас недоступен. Обнови страницу.');
  }
  if (!res.ok || json.data === undefined) throw Error(json.error || 'Не удалось загрузить данные.');
  return json;
}
export const message = (e: unknown) =>
  e instanceof Error && !/fetch|abort|network|load failed/i.test(e.message)
    ? e.message
    : 'Нет связи с источником данных. Проверь подключение и попробуй ещё раз.';

type Remote<T> = { key: { url: string | null }; response?: Result<T>; error?: string };
export function useRequest<T>(url: string | null, refresh = 0, seed?: T) {
  const [revision, setRevision] = useState(0);
  // A new request is pending until its own result arrives. A refresh may still show
  // the previous response for the same URL while it waits.
  const key = useMemo(() => ({ url, refresh, revision }), [url, refresh, revision]);
  const [state, set] = useState<Remote<T>>();
  const retry = useCallback(() => setRevision((v) => v + 1), []);
  useEffect(() => {
    if (!url) return;
    const ac = new AbortController();
    request<T>(url + (refresh || revision ? '&fresh=1' : ''), ac.signal)
      .then((response) => {
        if (!ac.signal.aborted) set({ key, response });
      })
      .catch((e) => {
        if (!ac.signal.aborted)
          set((prev) => ({
            key,
            response: prev?.key.url === url ? prev.response : undefined,
            error: message(e),
          }));
      });
    return () => ac.abort();
  }, [key, url, refresh, revision]);
  const response = url && state?.key.url === url ? state.response : undefined;
  return {
    value: response?.data ?? seed,
    loading: !!url && state?.key !== key,
    error: state?.key === key && state.error ? translate(state.error) : undefined,
    stale: !!response?.stale,
    at: response?.at,
    retry,
  };
}
const subscribeHydration = () => () => {};
const onClient = () => true;
const onServer = () => false;

export function useSaved<T>(key: string, initial: T) {
  // Render the same default value on the server and during hydration. For the
  // standalone build the local preferences are available on the very first frame.
  const ready = useSyncExternalStore(subscribeHydration, onClient, onServer);
  const [value, set] = useState<T>(() => {
    if (typeof window === 'undefined') return initial;
    try {
      const v = localStorage.getItem('offset.' + key) ?? localStorage.getItem('kuro.' + key);
      if (v != null) {
        const next = JSON.parse(v);
        if (next != null && typeof next === typeof initial && Array.isArray(initial) === Array.isArray(next))
          return next as T;
      }
    } catch {}
    return initial;
  });
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem('offset.' + key, JSON.stringify(value));
        localStorage.removeItem('kuro.' + key);
      } catch {}
  }, [key, value, ready]);
  return [ready ? value : initial, set, ready] as const;
}
export function useDelay<T>(value: T, ms: number) {
  const [delayed, set] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => set(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return delayed;
}
export interface Route {
  q: string;
  mode: Mode;
  screen: Screen;
  section: Section;
  vs: string;
  list: ResultView;
  focus: string;
}
export const initialRoute: Route = {
  q: '',
  mode: 'osu',
  section: 'overview',
  screen: 'home',
  vs: '',
  list: 'best',
  focus: '',
};
export function readRoute(search = location.search): Route {
  const query = new URLSearchParams(search);
  const screen = query.get('view'),
    mode = query.get('mode'),
    section = query.get('tab');
  const list = query.get('list');
  const q = screen === 'home' ? '' : (query.get('u') ?? '').trim();
  const view =
    screen === 'rankings' || screen === 'comparison' || screen === 'favorites' ? screen : q ? 'profile' : 'home';
  return nextRoute(initialRoute, {
    list: list && Object.hasOwn(LISTS, list) ? (list as ResultView) : 'best',
    focus: query.get('focus')?.slice(0, 16) ?? '',
    q,
    mode: isMode(mode) ? mode : 'osu',
    vs: view === 'comparison' && q ? (query.get('vs') ?? '').trim() : '',
    section: section && Object.hasOwn(SECTIONS, section) ? (section as Section) : 'overview',
    screen: view,
  });
}
export function routePath(r: Route) {
  const params = new URLSearchParams();
  if (r.q && r.screen !== 'home') params.set('u', r.q);
  if (r.mode !== 'osu') params.set('mode', r.mode);
  if (r.screen !== 'profile' && r.screen !== 'home') params.set('view', r.screen);
  if (r.section !== 'overview' && r.screen === 'profile') params.set('tab', r.section);
  if (r.section === 'scores' && r.screen === 'profile' && r.list !== 'best') params.set('list', r.list);
  if (r.section === 'maps' && r.screen === 'profile' && r.focus) params.set('focus', r.focus);
  if (r.q && r.vs && r.screen === 'comparison') params.set('vs', r.vs);
  const query = params.toString();
  return query ? '/?' + query : '/';
}
export function routeURL(r: Route, origin = window.location.origin) {
  return new URL(routePath(r), origin).toString();
}
export function nextRoute(current: Route, patch: Partial<Route>): Route {
  const r = { ...current, ...patch };
  if (r.screen === 'home' || (r.screen === 'profile' && !r.q)) return { ...initialRoute, mode: r.mode };
  if (r.screen !== 'profile') r.section = 'overview';
  if (r.screen !== 'comparison' || !r.q) r.vs = '';
  if (r.section !== 'scores') r.list = 'best';
  if (r.section !== 'maps') r.focus = '';
  return r;
}
export function useRoute(onNavigate: () => void, initialSearch = '') {
  const [route, set] = useState(() => readRoute(initialSearch));
  const [ready, mark] = useState(false);
  const ref = useRef(route);
  useEffect(() => {
    const update = () => {
      const r = readRoute();
      ref.current = r;
      set(r);
      mark(true);
    };
    update();
    const back = () => {
      onNavigate();
      update();
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [onNavigate]);
  const go = useCallback(
    (patch: Partial<Route>, stay = false) => {
      onNavigate();
      const r = nextRoute(ref.current, patch);
      const dest = routeURL(r);
      if (location.href !== dest) history.pushState({}, '', dest);
      ref.current = r;
      set(r);
      if (!stay) window.scrollTo({ top: 0, behavior: 'instant' });
      else if (patch.section) {
        const tabs = document.querySelector('.profile-nav');
        if (tabs && tabs.getBoundingClientRect().top < 0)
          tabs.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    },
    [onNavigate],
  );
  return { route, go, ready };
}
