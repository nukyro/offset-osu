'use client';
import { translate, chooseLanguage, type Language } from '@/lib/i18n';

import leaders from '@/data/leaders.json';
import {
  namedPlayer,
  normalizePlayer,
  path,
  ranked,
  nextRoute,
  routePath,
  type Route,
  useDelay,
  useRequest,
  validPlayerName,
  validQuery,
} from '@/lib/client';
import type { PlayerLink, Screen } from '@/lib/types';
import {
  ArrowRight,
  CornerDownLeft,
  House,
  Search,
  Settings2,
  Star,
  Swords,
  Trophy,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState, type RefObject, type ReactNode } from 'react';
import { useApp } from './context';
import { Avatar, Brand, Country } from './ui';
const known = [
  ...leaders,
  { id: 4504101, name: 'WhiteCat', country: 'DE', rank: null, pp: 0 },
  { id: 4787150, name: 'Vaxei', country: 'US', rank: null, pp: 0 },
  { id: 124493, name: 'chocomint', country: 'JP', rank: null, pp: 0 },
];

export function PlayerSearch({
  field,
  onFind,
  placeholder = translate('Найти игрока…'),
  exclude,
  compare = false,
  hero = false,
  pair,
}: {
  field?: RefObject<HTMLInputElement | null>;
  onFind: (q: string) => void;
  placeholder?: string;
  exclude?: number;
  compare?: boolean;
  hero?: boolean;
  pair?: { value: string; edit: (s: string) => void; label: string; focus: () => void };
}) {
  const { recent, favorites, route } = useApp();
  const [draft, setDraft] = useState(''),
    [open, setOpen] = useState(false),
    [index, setIndex] = useState(-1);
  const text = pair?.value ?? draft;
  const change = pair?.edit ?? setDraft;
  const [warning, warn] = useState('');
  const ownField = useRef<HTMLInputElement>(null);
  const ref = field ?? ownField;
  const form = useRef<HTMLFormElement>(null);
  const id = 'matches' + useId().replaceAll(':', '');
  const q = validQuery(text);
  const normalized = normalizePlayer(q).replace(/^@/, '');
  const choice = (player: PlayerLink) => (pair ? namedPlayer(player.name) : String(player.id));
  const delayed = useDelay(q, 220);
  const directory = useRequest<PlayerLink[]>(
    open && (!pair || delayed) ? path('directory', { q: delayed.replace(/^@/, ''), mode: route.mode }) : null,
  );
  const suggestions = [...recent, ...favorites, ...(directory.value ?? []), ...known]
    .filter((p, i, a) => p.id !== exclude && a.findIndex((v) => v.id === p.id) === i)
    .filter(
      (p) =>
        !normalized ||
        p.name.toLowerCase().replaceAll('_', ' ').includes(normalized) ||
        String(p.id).startsWith(normalized),
    )
    .slice(0, 5);
  // The two-player setup already has quick picks beneath it. Keep the other field
  // and submit button visible until a partial query has actual matches.
  const exact = suggestions.some((p) => normalizePlayer(p.name) === normalized || String(p.id) === q);
  const expanded = open && (!pair || !!warning || (!!q && !!suggestions.length && !exact) || index >= 0);
  useEffect(() => {
    if (!expanded) return;
    if (index >= 0) document.getElementById(id + index)?.scrollIntoView({ block: 'nearest' });
    else {
      const list = document.getElementById(id);
      if (list) list.scrollTop = 0;
    }
  }, [id, index, expanded]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!form.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', outside);
    return () => window.removeEventListener('pointerdown', outside);
  }, [open]);
  const submit = (query: string) => {
    if (!query) {
      setOpen(true);
      ref.current?.focus();
      return;
    }
    if (!validPlayerName(query)) {
      warn('Введи ник латиницей, ID или ссылку на профиль osu!.');
      setOpen(true);
      return;
    }
    setOpen(false);
    if (!pair) change('');
    setIndex(-1);
    ref.current?.blur();
    warn('');
    onFind(query);
  };
  return (
    <form
      ref={form}
      className={
        'player-search' + (open ? ' focused' : '') + (compare ? ' vs-search' : '') + (hero ? ' hero-search' : '')
      }
      onSubmit={(e) => {
        e.preventDefault();
        submit(index >= 0 && suggestions[index] ? choice(suggestions[index]) : q);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      {hero || pair ? (
        <Search className="search-symbol" aria-hidden="true" size={hero ? 22 : 19} />
      ) : (
        <button
          type="submit"
          className="search-submit"
          aria-label={compare ? translate('Найти соперника') : translate('Найти игрока')}
        >
          <Search size={19} />
        </button>
      )}
      <input
        ref={ref}
        role="combobox"
        aria-expanded={expanded}
        aria-controls={expanded ? id : undefined}
        aria-autocomplete="list"
        aria-activedescendant={expanded && index >= 0 && suggestions[index] ? id + index : undefined}
        value={text}
        onChange={(e) => {
          change(e.target.value);
          setOpen(true);
          setIndex(-1);
          warn('');
        }}
        placeholder={placeholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        autoCapitalize="none"
        maxLength={128}
        aria-label={
          pair?.label ?? (compare ? translate('Игрок для сравнения') : translate('Ник или ID игрока osu!'))
        }
        enterKeyHint={pair ? 'next' : 'search'}
        onFocus={() => {
          pair?.focus();
          setOpen(true);
          setIndex(-1);
        }}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Tab' && pair) setOpen(false);
          if (e.key === 'Escape') {
            setOpen(false);
            ref.current?.blur();
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true);
            setIndex((i) =>
              e.key === 'ArrowDown' ? Math.min(i + 1, suggestions.length - 1) : Math.max(-1, i - 1),
            );
          }
        }}
      />
      {text ? (
        <button
          type="button"
          className="clear"
          tabIndex={pair ? -1 : 0}
          onClick={() => {
            change('');
            setIndex(-1);
            warn('');
            ref.current?.focus();
          }}
          aria-label={translate('Очистить')}
        >
          <X size={16} />
        </button>
      ) : compare ? (
        <CornerDownLeft size={16} />
      ) : (
        <kbd>/</kbd>
      )}
      {hero && (
        <button type="submit" className="go-search">
          {translate('Найти')} <ArrowRight size={18} />
        </button>
      )}
      {expanded && (
        <div className="popup matches" id={id} role="listbox" aria-label={translate('Игроки')}>
          {warning ? (
            <p className="search-hint">{translate(warning)}</p>
          ) : q && !pair ? (
            <button
              type="button"
              className={'direct-search' + (index < 0 ? ' highlighted' : '')}
              onClick={() => submit(q)}
            >
              <Search size={16} />
              <span>
                {translate('Найти «')}
                {q}»
              </span>
              <CornerDownLeft size={15} />
            </button>
          ) : null}
          {!!suggestions.length && (
            <span className="search-caption">
              {q
                ? translate('Совпадения')
                : recent.length || favorites.length
                  ? translate('Недавние и популярные')
                  : translate('Популярные игроки')}
            </span>
          )}
          {suggestions.map((s, i) => (
            <button
              type="button"
              key={s.id}
              id={id + i}
              role="option"
              aria-selected={index === i}
              className={index === i ? 'highlighted' : ''}
              onClick={() => submit(choice(s))}
            >
              <Avatar player={s} size={32} />
              <strong>{s.name}</strong>
              <Country code={s.country} />
              <span className="hint-rank">
                {s.rank && ('mode' in s ? s.mode === route.mode : route.mode === 'osu')
                  ? ranked(s.rank)
                  : 'ID ' + s.id}
              </span>
            </button>
          ))}
          {!q && <p className="search-hint">{translate('Ник, ID или ссылка на профиль osu!')}</p>}
        </div>
      )}
    </form>
  );
}

// Both the standalone version and the hosted site use the same History API router.
export function SectionLink({
  to,
  children,
  className,
  label,
}: {
  to: Partial<Route>;
  children: ReactNode;
  className: string;
  label?: string;
}) {
  const { route, go } = useApp();
  return (
    <a
      className={className}
      href={routePath(nextRoute(route, to))}
      aria-label={label}
      onClick={(event) => {
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        event.preventDefault();
        go(to);
      }}
    >
      {children}
    </a>
  );
}

const screens: { key: Screen; label: string; Icon: typeof UserRound }[] = [
  { key: 'home', label: 'Главная', Icon: House },
  { key: 'profile', label: 'Профиль', Icon: UserRound },
  { key: 'rankings', label: 'Рейтинг', Icon: Trophy },
  { key: 'comparison', label: 'Сравнение', Icon: Swords },
];
export function Header({
  field,
  settings,
  lang,
}: {
  lang: Language;
  field: RefObject<HTMLInputElement | null>;
  settings: () => void;
}) {
  const { route, go, find, favorites, saved } = useApp();
  const inlineSearch = route.screen === 'home' || (route.screen === 'comparison' && !route.q);
  return (
    <header className={inlineSearch ? 'app-header direct-input' : 'app-header'}>
      <div className="frame header-body">
        <SectionLink
          className="home"
          to={{ screen: 'home', mode: 'osu' }}
          label={translate('offset! — на главную')}
        >
          <Brand />
        </SectionLink>
        <nav className={'main-nav' + (route.q ? ' with-player' : '')} aria-label={translate('Разделы сайта')}>
          {screens
            .filter(({ key }) => key !== 'profile' || !!route.q)
            .map(({ key, label, Icon }) => (
              <button
                key={key}
                onClick={() => go({ screen: key, section: 'overview' })}
                aria-current={route.screen === key ? 'page' : undefined}
              >
                <Icon size={17} />
                {translate(label)}
              </button>
            ))}
        </nav>
        {!inlineSearch && <PlayerSearch field={field} onFind={(q) => find(q)} />}
        <div className="shortcuts">
          <div role="group" aria-label={translate('Язык интерфейса')} className="language-switch">
            {(['ru', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                lang={code}
                aria-pressed={lang === code}
                className={lang === code ? 'selected' : ''}
                aria-label={code === 'ru' ? 'Русский' : 'English'}
                title={code === 'ru' ? 'Русский' : 'English'}
                onClick={() => chooseLanguage(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            className="icon ghost"
            aria-label={translate('Избранное')}
            aria-current={route.screen === 'favorites' ? 'page' : undefined}
            title={translate('Избранное ·') + ' ' + (favorites.length + saved.length)}
            onClick={() => go({ screen: 'favorites' })}
          >
            <Star size={20} fill={route.screen === 'favorites' ? 'currentColor' : 'none'} />
          </button>
          <button
            className="icon ghost"
            aria-label={translate('Настройки')}
            title={translate('Настройки')}
            onClick={settings}
          >
            <Settings2 size={20} />
          </button>
        </div>
      </div>
    </header>
  );
}
