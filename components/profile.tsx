'use client';
import { translate } from '@/lib/i18n';

import { calendar, download, number, pct, playerRef, playerURL, ranked, stamp } from '@/lib/client';
import { SECTIONS, type Section } from '@/lib/types';
import {
  ChartNoAxesCombined,
  ChevronDown,
  CircleDot,
  Clock3,
  Crosshair,
  Download,
  Ellipsis,
  ExternalLink,
  Flag,
  Globe2,
  Layers3,
  LayoutGrid,
  ListMusic,
  Medal,
  RefreshCw,
  Share2,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  UserRound,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ModPanel, SkillPanel, TrendChart } from './charts';
import { useApp, useProfile } from './context';
import { Avatar, Country, Empty, Loader, ModeSelect, Notice, ScoreRow, Tabs } from './ui';

export const profileIcons = {
  overview: LayoutGrid,
  scores: ListMusic,
  skills: Crosshair,
  history: ChartNoAxesCombined,
  maps: Layers3,
  medals: Medal,
  details: UserRound,
};

export function ProfileHeader() {
  const { player: p, track, stale, scores, forms, skills, extra } = useProfile();
  const { favorites, route, go, toggleFavorite, share, refresh, refreshing, toast } = useApp();
  const [menu, showMenu] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const favorite = favorites.some((x) => x.id === p.id);
  useEffect(() => {
    if (!menu) return;
    const down = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) showMenu(false);
    };
    const keyboard = (e: KeyboardEvent) => {
      if (e.key === 'Escape') showMenu(false);
    };
    window.addEventListener('pointerdown', down);
    window.addEventListener('keydown', keyboard);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('keydown', keyboard);
    };
  }, [menu]);
  const tabs = Object.keys(SECTIONS) as Section[];
  const secondary = tabs.slice(3);
  const selected = secondary.includes(route.section) ? route.section : '';
  const online = p.online && !stale;
  const stats = [
    [Globe2, translate('Мировой ранг'), ranked(p.rank)],
    [Flag, translate('Ранг в стране'), ranked(p.countryRank)],
    [
      Zap,
      'Performance',
      <>
        {number(p.pp)}
        <small> pp</small>
      </>,
    ],
    [Target, translate('Точность'), pct(p.acc)],
    [CircleDot, translate('Сыграно игр'), number(p.plays)],
    [
      Clock3,
      translate('Время в игре'),
      <>
        {number(Math.floor(p.hours))}
        <small> {translate('ч')}</small>
      </>,
    ],
  ] as const;
  return (
    <>
      <section className="profile-card" aria-label={translate('Профиль') + ' ' + p.name}>
        <div className="hero">
          <div className="identity">
            <Avatar player={p} size={114} active={online} />
            <div className="who">
              <div className="username">
                <h1 className={p.name.length > 12 ? 'long-name' : ''}>{p.name}</h1>
                <a
                  className="official"
                  title={translate('Профиль на osu!')}
                  aria-label={translate('Профиль на osu!')}
                  target="_blank"
                  rel="noreferrer"
                  href={playerURL(p.id, p.mode)}
                >
                  <ExternalLink size={18} />
                </a>
              </div>
              <div className="user-meta">
                <Country code={p.country} text />
                {p.joined && (
                  <>
                    <i />
                    <span title={calendar(p.joined)}>
                      {translate('В игре с')} {p.joined.slice(0, 4)}
                    </span>
                  </>
                )}
              </div>
              <div
                className="level"
                title={translate('Уровень') + ' ' + p.level + ' · ' + p.progress + translate('% прогресса')}
              >
                <span>
                  {translate('Ур.')} {p.level}
                </span>
                <span className="level-line">
                  <span style={{ width: p.progress + '%' }} />
                </span>
                <span>{p.progress}%</span>
              </div>
            </div>
          </div>
          <div className="profile-actions">
            <button
              className={'btn hero-fav' + (favorite ? ' saved' : '')}
              onClick={() => toggleFavorite(playerRef(p))}
              aria-label={favorite ? translate('Удалить из избранного') : translate('В избранное')}
              aria-pressed={favorite}
            >
              <Star size={17} fill={favorite ? 'currentColor' : 'none'} />
              <span>{favorite ? translate('В избранном') : translate('В избранное')}</span>
            </button>
            <button
              className="icon hero-share"
              title={translate('Поделиться профилем')}
              aria-label={translate('Поделиться профилем')}
              onClick={share}
            >
              <Share2 size={17} />
            </button>
            <div className="menu-holder" ref={box}>
              <button
                className="icon"
                aria-label={translate('Другие действия')}
                aria-expanded={menu}
                onClick={() => showMenu(!menu)}
              >
                <Ellipsis size={19} />
              </button>
              {menu && (
                <div className="popup menu">
                  <button
                    className="phone-share"
                    onClick={() => {
                      showMenu(false);
                      share();
                    }}
                  >
                    <Share2 />
                    {translate('Поделиться')}
                  </button>
                  <button
                    onClick={() => {
                      showMenu(false);
                      go({ screen: 'comparison', vs: '' });
                    }}
                  >
                    <Swords />
                    {translate('Сравнить игрока')}
                  </button>
                  <button
                    disabled={refreshing}
                    onClick={() => {
                      showMenu(false);
                      refresh();
                    }}
                  >
                    <RefreshCw className={refreshing ? 'rotate' : ''} />
                    {translate('Обновить данные')}
                  </button>
                  <button
                    onClick={() => {
                      showMenu(false);
                      download(
                        'offset-' + p.id + '-' + p.mode + '.json',
                        JSON.stringify(
                          {
                            player: p,
                            extra,
                            tracking: track,
                            scores,
                            forms,
                            skills: skills.map((s) => ({ ...s, examples: s.examples.map((x) => x.scoreId) })),
                          },
                          null,
                          2,
                        ),
                      );
                      toast(translate('Профиль сохранён в JSON'));
                    }}
                  >
                    <Download />
                    {translate('Скачать JSON')}
                  </button>
                  <small>
                    {p.source} · {stamp(p.captured)}
                  </small>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="numbers">
          {stats.map(([Icon, label, value]) => (
            <div className="hero-stat" key={label}>
              <span>
                <Icon size={16} />
                {label}
              </span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </section>
      {stale && (
        <Notice
          text={translate('Нет свежего ответа. Показан снимок от') + ' ' + stamp(p.captured) + '.'}
          retry={refresh}
        />
      )}
      <div className="profile-nav">
        <div className="subtabs" role="navigation" aria-label={translate('Статистика игрока')}>
          {tabs.map((key) => {
            const Icon = profileIcons[key];
            return (
              <button
                key={key}
                aria-current={key === route.section ? 'page' : undefined}
                onClick={() => go({ section: key }, true)}
              >
                <Icon size={17} />
                {translate(SECTIONS[key])}
              </button>
            );
          })}
          <label className="more-sections" aria-current={selected ? 'page' : undefined}>
            <span>{selected ? translate(SECTIONS[selected]) : translate('Ещё')}</span>
            <ChevronDown size={15} />
            <select
              value={selected}
              aria-label={translate('Другие разделы игрока')}
              onChange={(e) => go({ section: e.target.value as Section }, true)}
            >
              <option value="" disabled>
                {translate('Ещё разделы')}
              </option>
              {secondary.map((s) => (
                <option key={s} value={s}>
                  {translate(SECTIONS[s])}
                </option>
              ))}
            </select>
          </label>
        </div>
        <ModeSelect value={p.mode} onChange={(mode) => go({ mode, section: route.section }, true)} />
      </div>
    </>
  );
}

export function Overview() {
  const {
    player: p,
    scores,
    fetching,
    error,
    retryScores,
    extra,
    historyLoading,
    extraError,
    retryExtra,
  } = useProfile();
  const { list, go } = useApp();
  const [kind, setKind] = useState<'best' | 'recent'>('best');
  const items = kind === 'best' ? scores : (extra?.recent ?? []);
  const waiting = kind === 'best' ? fetching : historyLoading || fetching;
  const problem = kind === 'best' ? error : extraError;
  return (
    <div className="overview">
      <div className="chart-grid">
        <SkillPanel />
        <TrendChart />
      </div>
      <div className="summary-grid">
        <section className="panel highlights">
          <div className="section-head">
            <h2>
              <Trophy />
              {translate('Результаты')}
            </h2>
            <Tabs
              value={kind}
              onChange={setKind}
              labels={{ best: translate('Лучшие'), recent: translate('Недавние') }}
              label={translate('Тип результата')}
            />
            <button className="text-btn" onClick={() => list(kind)}>
              {translate('Все')}
              <span className="all-plays"> {translate('результаты')}</span>
            </button>
          </div>
          {waiting && !items.length ? (
            <Loader />
          ) : problem && !items.length ? (
            <Notice text={problem} retry={kind === 'best' ? retryScores : retryExtra} />
          ) : items.length ? (
            <div className="plays">
              {items.slice(0, 5).map((s, i) => (
                <ScoreRow key={s.scoreId} play={s} index={i + 1} compact />
              ))}
            </div>
          ) : (
            <Empty
              title={
                kind === 'recent' ? translate('Нет недавних игр') : translate('Нет результатов в этом режиме')
              }
            >
              <button onClick={() => list(kind)} className="text-btn">
                {translate('Открыть раздел')}
              </button>
            </Empty>
          )}
        </section>
        <ModPanel />
      </div>
      <div className="summary-grid secondary">
        <section className="panel">
          <div className="section-head">
            <h2>
              <Medal />
              {translate('Последние награды')}
            </h2>
            <button className="text-btn" onClick={() => go({ section: 'medals' }, true)}>
              {translate('Все награды')}
            </button>
          </div>
          {p.medals.length ? (
            <div className="trophies">
              {p.medals.slice(0, 6).map((m) => (
                <button
                  onClick={() => go({ section: 'medals' }, true)}
                  key={m.id}
                  title={m.name + ' · ' + calendar(m.date)}
                >
                  {m.image ? (
                    <img src={m.image} width={64} height={64} alt={m.name} loading="lazy" />
                  ) : (
                    <Medal size={40} />
                  )}
                </button>
              ))}
            </div>
          ) : (
            <Empty title={translate('Наград пока нет')} />
          )}
        </section>
        <section className="panel extra-quick">
          <div className="section-head">
            <h2>
              <Sparkles />
              {translate('В профиле')}
            </h2>
            <button className="text-btn" onClick={() => go({ section: 'details' }, true)}>
              {translate('Подробнее')}
            </button>
          </div>
          <div className="quick-values">
            <span>
              <strong>{ranked(p.peak)}</strong>
              {translate('Пиковый ранг')}
            </span>
            <span>
              <strong>{number(p.maxCombo)}×</strong>
              {translate('Макс. комбо')}
            </span>
            <span>
              <strong>{number(p.followers)}</strong>
              {translate('Подписчики')}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
