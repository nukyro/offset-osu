'use client';
import { translate, language } from '@/lib/i18n';

import { MODES, type Mode } from '@/lib/types';
import { ArrowUpRight, History, Trash2 } from 'lucide-react';
import type { RefObject } from 'react';
import { useApp } from './context';
import { PlayerSearch, SectionLink } from './header';
import { Avatar, Country } from './ui';
import { Rhythm } from './rhythm';

const modes: Record<Mode, string> = { osu: 'osu!', taiko: 'taiko', fruits: 'catch', mania: 'mania' };

function Ruleset({ mode }: { mode: Mode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="19"
      height="19"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <circle cx="12" cy="12" r="10" />
      {mode === 'osu' ? (
        <circle cx="12" cy="12" r="6.4" fill="currentColor" stroke="none" />
      ) : mode === 'mania' ? (
        <path strokeLinecap="round" strokeWidth="2.3" d="M8 9v6m4-8v10m4-8v6" />
      ) : mode === 'taiko' ? (
        <>
          <circle cx="12" cy="12" r="6.8" strokeWidth="1.6" />
          <path strokeWidth="1.7" d="M12 5v14" />
        </>
      ) : (
        <g fill="currentColor" stroke="none">
          <circle cx="8.8" cy="9.5" r="2.45" />
          <circle cx="15.2" cy="9.5" r="2.45" />
          <circle cx="12" cy="15.1" r="2.45" />
        </g>
      )}
    </svg>
  );
}

const sections = [
  { screen: 'rankings', name: 'Рейтинг', caption: 'Топ мира и стран' },
  { screen: 'comparison', name: 'Сравнение', caption: 'Навыки и PP двух игроков' },
  { screen: 'favorites', name: 'Избранное', caption: 'Сохранённые игроки и карты' },
] as const;

export function Home({
  field,
  clearRecent,
}: {
  field: RefObject<HTMLInputElement | null>;
  clearRecent: () => void;
}) {
  const { route, go, find, recent, toast } = useApp();
  return (
    <div className="start-page">
      <section className="intro" aria-labelledby="start-title">
        <div className="intro-art" aria-hidden="true">
          <Rhythm mode={route.mode} />
        </div>
        <div className="intro-inner">
          <h1 id="start-title">
            {language() === 'en' ? (
              <>
                <em>osu!</em> Player Stats
              </>
            ) : (
              <>
                Статистика <em>osu!</em>
              </>
            )}
          </h1>
          <p>{translate('Навыки, лучшие игры и прогресс игроков')}</p>
          <div className="rulesets" role="group" aria-label={translate('Режим игры')}>
            {(Object.keys(modes) as Mode[]).map((mode) => (
              <button
                key={mode}
                aria-pressed={route.mode === mode}
                aria-label={MODES[mode]}
                title={mode === 'osu' ? 'osu!standard' : MODES[mode]}
                onClick={() => go({ mode }, true)}
              >
                <Ruleset mode={mode} />
                {modes[mode]}
              </button>
            ))}
          </div>
          <PlayerSearch
            field={field}
            hero
            placeholder={translate('Ник, ID или ссылка')}
            onFind={(q) => find(q)}
          />
        </div>
      </section>
      <nav className="start-menu" aria-label={translate('Главное меню')}>
        {sections.map(({ screen, name, caption }) => (
          <SectionLink className={'jump jump-' + screen} key={screen} to={{ screen }}>
            <span className="jump-art" aria-hidden="true" />
            <span className="jump-title">
              {translate(name)}
              <ArrowUpRight aria-hidden="true" size={18} />
            </span>
            <span className="jump-description">{translate(caption)}</span>
          </SectionLink>
        ))}
      </nav>
      {!!recent.length && (
        <section className="recent-section" aria-label={translate('История просмотра')}>
          <div className="between">
            <h2>
              <History size={19} />
              {translate('Недавние профили')}
            </h2>
            <button
              className="text-btn"
              onClick={() => {
                clearRecent();
                toast(translate('История поиска очищена'));
              }}
              aria-label={translate('Очистить историю')}
            >
              <Trash2 size={15} />
              {translate('Очистить')}
            </button>
          </div>
          <div className="recent-players">
            {recent.map((p) => (
              <button key={p.id} onClick={() => find(String(p.id), p.mode)}>
                <Avatar player={p} size={37} />
                <span>
                  <strong>{p.name}</strong>
                  <small>
                    <Country code={p.country} />
                    {MODES[p.mode]}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
