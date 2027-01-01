'use client';
import { translate, chooseLanguage, language, preferredLanguage, subscribeLanguage } from '@/lib/i18n';

import { copy, playerRef, routeURL, stamp, useRoute, useSaved } from '@/lib/client';
import { MODES, type Card, type MapItem, type Mode } from '@/lib/types';
import { AlertCircle, CheckCircle2, CircleHelp, RefreshCw, Search, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppContext, ProfileContext, type AppState } from './context';
import { Info, MapDetail, Preferences, ShareLink, SkillDetail } from './details';
import { Header } from './header';
import { Home } from './home';
import { Comparison, ComparisonStart, Favorites, Rankings } from './players';
import { ProfileHeader } from './profile';
import { Sections } from './sections';
import { Loader, Modal } from './ui';
import { usePlayer } from './use-player';

export default function Dashboard({ initialSearch = '' }: { initialSearch?: string }) {
  const lang = useSyncExternalStore(subscribeLanguage, language, () => 'ru' as const);
  useEffect(() => {
    const url = new URL(window.location.href);
    chooseLanguage(preferredLanguage(url.search));
    if (url.searchParams.has('lang')) {
      url.searchParams.delete('lang');
      history.replaceState(history.state, '', url);
    }
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    const description = document.querySelector('meta[name="description"]');
    description?.setAttribute(
      'content',
      lang === 'en'
        ? 'Look up osu! players, compare skills and scores, track progress and find practice maps.'
        : 'Найди свой профиль osu!, разбери навыки и результаты, сравни прогресс и выбери карты для тренировки.',
    );
  }, [lang]);
  const [dialog, setDialog] = useState<{ title: string; content: ReactNode; revision: number } | null>(null);
  const close = useCallback(() => setDialog(null), []);
  const { route, go, ready } = useRoute(close, initialSearch);
  const [recent, saveRecent, recentReady] = useSaved<Card[]>('recent', []);
  const [favorites, fav] = useSaved<Card[]>('favorites', []);
  const [saved, bookmark] = useSaved<MapItem[]>('maps', []);
  const [contrast, setContrast] = useSaved<boolean>('contrast', false);

  const [progress, trigger] = useState(0);
  const [notification, setNote] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const [reload, setReload] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const toast = useCallback((s: string) => {
    window.clearTimeout(timer.current);
    setNote(s);
    timer.current = window.setTimeout(() => setNote(''), 3200);
  }, []);
  const modal = (title: string, content: ReactNode) =>
    setDialog((prev) => ({ title, content, revision: (prev?.revision ?? 0) + 1 }));
  const focusSearch = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    search.current?.focus();
    search.current?.select();
  }, []);
  const home = route.screen === 'home';
  const setup = route.screen === 'comparison' && !route.q;
  const visible = !!route.q && (route.screen === 'profile' || route.screen === 'comparison');
  const { profile, refreshing, error, loading, fetched, retry } = usePlayer(
    route.q,
    route.mode,
    progress,
    ready && visible,
    route.section !== 'overview',
  );
  const p = profile?.player;
  const find = (q: string, mode?: Mode) => {
    if (q === route.q && (!mode || mode === route.mode)) retry();
    go({ q, mode: mode ?? route.mode, screen: 'profile', section: 'overview', vs: '' });
  };
  useEffect(() => {
    if (!recentReady || !ready || !p || !visible || !fetched) return;
    saveRecent((old) => [playerRef(p), ...old.filter((q) => q.id !== p.id)].slice(0, 8));
  }, [recentReady, ready, p, fetched, visible, saveRecent]);
  useEffect(() => {
    if (!ready) return;
    document.title = home
      ? translate('offset! — статистика игроков osu!')
      : (route.screen === 'rankings'
          ? translate('Рейтинг')
          : route.screen === 'favorites'
            ? translate('Избранное')
            : route.screen === 'comparison'
              ? translate('Сравнение')
              : (p?.name ?? route.q)) +
        ' · offset! — ' +
        MODES[route.mode];
  }, [ready, home, route, p?.name, lang]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (dialog || (e.target as HTMLElement)?.closest('input,select,textarea,[contenteditable]')) return;
      if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        focusSearch();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [dialog, focusSearch]);
  useEffect(() => {
    if (!reload || refreshing) return;
    const t = window.setTimeout(() => {
      toast(
        error || profile?.error || profile?.stale
          ? translate('Показаны последние доступные данные')
          : translate('Профиль обновлён'),
      );
      setReload(false);
    }, 200);
    return () => window.clearTimeout(t);
  }, [refreshing, profile?.stale, profile?.error, reload, error, toast]);
  const state: AppState = {
    route,
    go,
    find,
    focusSearch,
    recent,
    favorites,
    saved,
    modal,
    close,
    toast,
    contrast,
    setContrast,
    toggleFavorite: (card) => {
      const exists = favorites.some((c) => c.id === card.id);
      fav(exists ? favorites.filter((c) => c.id !== card.id) : [card, ...favorites]);
      toast(exists ? translate('Игрок удалён из избранного') : translate('Игрок добавлен в избранное'));
    },
    toggleMap: (m) => {
      const exists = saved.some((c) => c.mapId === m.mapId);
      const { mapId, setId, mode, title, artist, version, creator, stars, duration, status, nsfw } = m;
      bookmark(
        exists
          ? saved.filter((c) => c.mapId !== m.mapId)
          : [{ mapId, setId, mode, title, artist, version, creator, stars, duration, status, nsfw }, ...saved],
      );
      toast(exists ? translate('Карта удалена из избранного') : translate('Карта сохранена'));
    },
    openMap: (m) => modal(translate('Карта'), <MapDetail item={m} />),
    openPlay: (s) => modal(translate('Результат'), <MapDetail item={s} />),
    openSkill: (s) => modal(s.name, <SkillDetail skill={s} />),
    list: (k) => go({ section: 'scores', list: k }, true),
    listType: route.list,
    refresh: () => {
      setReload(true);
      trigger((n) => n + 1);
    },
    refreshing,
    progress,
    share: () => {
      const url = routeURL({ ...route, q: String(p?.id ?? route.q) });
      void copy(url).then((ok) => {
        if (ok) toast(translate('Ссылка на профиль скопирована'));
        else modal(translate('Поделиться'), <ShareLink url={url} />);
      });
    },
    about: () => modal(translate('О данных и расчётах'), <Info />),
  };
  return (
    <AppContext.Provider value={state}>
      <ProfileContext.Provider value={profile ?? null}>
        <div className={'app' + (home ? ' start' : '') + (contrast ? ' high-contrast' : '')}>
          <Header
            lang={lang}
            field={search}
            settings={() => modal(translate('Настройки'), <Preferences clear={() => saveRecent([])} />)}
          />
          <main className="frame body-frame">
            {home ? (
              <Home field={search} clearRecent={() => saveRecent([])} />
            ) : setup ? (
              <ComparisonStart field={search} />
            ) : route.screen === 'rankings' ? (
              <Rankings />
            ) : route.screen === 'favorites' ? (
              <Favorites />
            ) : profile ? (
              route.screen === 'comparison' ? (
                <Comparison />
              ) : (
                <>
                  <ProfileHeader />
                  <div className="tab-content" key={route.section + '-' + p!.id + '-' + p!.mode}>
                    <Sections />
                  </div>
                </>
              )
            ) : error && !loading ? (
              <section className="panel failure">
                <AlertCircle size={32} />
                <h1>
                  {translate('Не удалось открыть «')}
                  {route.q}»
                </h1>
                <p>{translate(error)}</p>
                <div className="actions">
                  <button className="btn primary" onClick={focusSearch}>
                    <Search />
                    {translate('Искать снова')}
                  </button>
                  <button className="btn" onClick={retry}>
                    <RefreshCw />
                    {translate('Повторить')}
                  </button>
                </div>
                {route.screen === 'comparison' ? (
                  <button className="text-btn" onClick={() => go({ q: '', vs: '' })}>
                    {translate('Выбрать другую пару')}
                  </button>
                ) : (
                  <button className="text-btn" onClick={() => go({ screen: 'home' })}>
                    {translate('На главную')}
                  </button>
                )}
              </section>
            ) : (
              <section className="skeleton" aria-live="polite">
                <div>
                  <span />
                  {translate('Загружаем профиль')} {route.q}…
                </div>
                <Loader rows={5} />
              </section>
            )}
          </main>
          <footer className="frame">
            <div>
              <strong>offset!</strong>
              <span>{translate('Независимая статистика osu!')}</span>
            </div>
            {visible && p && (
              <button disabled={refreshing} onClick={state.refresh} title={translate('Обновить профиль')}>
                <RefreshCw size={15} className={reload ? 'rotate' : ''} />
                {stamp(p.captured)}
              </button>
            )}
            <button onClick={state.about}>
              <CircleHelp size={16} />
              {translate('Данные и методика')}
            </button>
          </footer>
          {dialog && (
            <Modal title={dialog.title} onClose={close} key={dialog.revision}>
              {dialog.content}
            </Modal>
          )}
          {notification && (
            <aside className="toast" role="status">
              <CheckCircle2 size={17} />
              {notification}
              <button aria-label={translate('Скрыть')} onClick={() => setNote('')}>
                <X size={16} />
              </button>
            </aside>
          )}
        </div>
      </ProfileContext.Provider>
    </AppContext.Provider>
  );
}
