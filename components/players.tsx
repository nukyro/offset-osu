'use client';
import { translate, locale } from '@/lib/i18n';

import leaders from '@/data/leaders.json';
import {
  namedPlayer,
  normalizePlayer,
  number,
  path,
  pct,
  ranked,
  region,
  useRequest,
  validPlayerName,
  validQuery,
} from '@/lib/client';
import type { Board, Page, Row } from '@/lib/types';
import { Globe2, RotateCcw, Search, Star, Swords, X } from 'lucide-react';
import { useMemo, useRef, useState, type RefObject } from 'react';
import { RadarPlot, SkillIcon } from './charts';
import { useApp, useProfile } from './context';
import { PlayerSearch } from './header';
import { MapRows } from './maps';
import { Avatar, Country, Empty, Loader, ModeSelect, Notice, Tabs, Wait } from './ui';
import { usePlayer } from './use-player';

const countryCodes =
  'AU AT AZ AL DZ AR AM BY BE BG BO BA BR GB HU VE VN DE HK GR GE DK EG IL IN ID IE ES IT KZ CA QA KG CN CO KR CR LV LT MY MX MD MN NL NZ NO AE PE PL PT RO RU RS SG SK SI US TH TW TR UZ UA UY PH FI FR HR CZ CL CH SE EE ZA JP AF AO BD BH BN BW BF KH CM CV CF TD CG CD CU CY DO EC SV ET FJ GH GT HN IS IR IQ JO KE KW LA LB LI LU MK MG MT MA MM NP NI NG OM PK PA PY PR SA LK SY TN TT UG XK AD AG AI AW AX BB BJ BM BN BQ BS BT BZ CI CK CV CX DJ DM EH ER FO GA GD GG GI GL GM GN GP GQ GU GW GY HT IM JE JM KI KM KN KP KY LC LR LS LY MC ME MF MH ML MO MP MQ MR MS MU MV MW MZ NA NC NE NF NR NU PF PG PM PS PW RE RW SB SC SD SH SL SM SN SO SR SS ST SV SX SZ TC TG TK TL TM TO TV TZ VA VC VG VI VU WF WS YE YT ZM ZW'.split(
    ' ',
  );
export function Rankings() {
  const { route, go, find } = useApp();
  const [country, setRegion] = useState('');
  const [board, switchBoard] = useState<Board>('performance');
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const mode = route.mode;
  const seed = page === 1 && !country && mode === 'osu' && board === 'performance';
  const lookup = useRequest<Page<Row>>(
    path('rankings', { mode, country, board, page }),
    0,
    seed ? { items: leaders as Row[], more: true } : undefined,
  );
  const rows = lookup.value?.items ?? [];
  const pages = Math.ceil((lookup.value?.total ?? 10000) / 50);
  const filtered = rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.name.toLowerCase().includes(filter.toLowerCase().trim()));
  const languageTag = locale();
  const codes = useMemo(
    () =>
      [...new Set(countryCodes.filter((c) => /^[A-Z]{2}$/.test(c)))]
        .map((c) => [c, region(c)])
        .sort((a, b) => a[1].localeCompare(b[1], languageTag)),
    [languageTag],
  );
  const changePage = (n: number) => {
    setFilter('');
    setPage(n);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  return (
    <div className="full-page">
      <div className="page-head">
        <h1>{translate('Рейтинг игроков')}</h1>
        <ModeSelect
          value={mode}
          onChange={(m) => {
            setPage(1);
            go({ mode: m });
          }}
        />
      </div>
      <div className="filters">
        <Tabs<Board>
          value={board}
          labels={{ performance: translate('По PP'), score: translate('По счёту') }}
          onChange={(v) => {
            switchBoard(v);
            setPage(1);
          }}
          label={translate('Тип рейтинга')}
        />
        <label className="field">
          <Globe2 size={17} />
          <select
            value={country}
            onChange={(e) => {
              setRegion(e.target.value);
              setPage(1);
            }}
            aria-label={translate('Страна')}
          >
            <option value="">{translate('Весь мир')}</option>
            {codes.map(([c, n]) => (
              <option value={c} key={c}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="field grow">
          <Search size={17} />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={translate('Фильтр по странице')}
            aria-label={translate('Игроки на странице')}
          />
        </label>
      </div>
      {lookup.error && (
        <Notice
          text={seed ? translate('Нет связи с рейтингом. Показана сохранённая первая страница.') : lookup.error}
          retry={lookup.retry}
        />
      )}
      <div className={'panel ranking-table' + (board === 'score' ? ' by-score' : '')}>
        <div className="rank-row row-labels">
          <span>{translate('Место')}</span>
          <span>{translate('Игрок')}</span>
          <span>{translate('Точность')}</span>
          <span>{translate('Игр')}</span>
          <span>{translate('Рейтинговый счёт')}</span>
          <span>PP</span>
        </div>
        {lookup.loading && !rows.length ? (
          <Loader rows={8} />
        ) : !filtered.length ? (
          <Empty title={translate('Нет игроков по этим условиям')}>
            {translate('Измени страну или фильтр.')}
          </Empty>
        ) : (
          filtered.map(({ r, i }) => (
            <button key={r.id} className="rank-row" onClick={() => find(String(r.id), mode)}>
              <strong className="rank-num">#{number((page - 1) * 50 + i + 1)}</strong>
              <span className="player-cell">
                <Avatar player={r} size={38} />
                <Country code={r.country} />
                <strong>{r.name}</strong>
              </span>
              <span>{pct(r.acc)}</span>
              <span>{number(r.plays)}</span>
              <span className={board === 'score' ? 'lit' : ''}>{number(r.score)}</span>
              <strong className={board === 'performance' ? 'lit' : ''}>{number(r.pp)}</strong>
            </button>
          ))
        )}
      </div>
      <div className="pager">
        <button className="btn" disabled={page <= 1 || lookup.loading} onClick={() => changePage(page - 1)}>
          {translate('Назад')}
        </button>
        <span>
          {translate('Страница')} {page}
        </span>
        <button
          className="btn"
          disabled={page >= Math.min(pages, 200) || lookup.loading || !lookup.value?.more}
          onClick={() => changePage(page + 1)}
        >
          {translate('Далее')}
        </button>
      </div>
    </div>
  );
}
export function Favorites() {
  const { favorites, saved, find, toggleFavorite, focusSearch } = useApp();
  const [view, set] = useState<'players' | 'maps'>(!favorites.length && saved.length ? 'maps' : 'players');
  return (
    <div className="full-page">
      <div className="page-head">
        <h1>{translate('Избранное')}</h1>
        <Tabs
          value={view}
          onChange={set}
          label={translate('Избранное')}
          labels={{
            players: translate('Игроки ·') + ' ' + favorites.length,
            maps: translate('Карты ·') + ' ' + saved.length,
          }}
        />
      </div>
      <section className="panel">
        {view === 'players' ? (
          favorites.length ? (
            favorites.map((p) => (
              <div className="favorite-player" key={p.id}>
                <button className="player-cell" onClick={() => find(String(p.id), p.mode)}>
                  <Avatar player={p} />
                  <strong>{p.name}</strong>
                  <Country code={p.country} text />
                  <span>{p.mode === 'osu' ? 'osu!' : 'osu!' + (p.mode === 'fruits' ? 'catch' : p.mode)}</span>
                </button>
                <button
                  className="icon ghost"
                  aria-label={translate('Удалить') + ' ' + p.name}
                  onClick={() => toggleFavorite(p)}
                >
                  <Star size={18} fill="currentColor" />
                </button>
              </div>
            ))
          ) : (
            <Empty title={translate('Добавь первого игрока')}>
              {translate('Открой профиль и нажми звезду.')}
              <div>
                <button className="btn" onClick={focusSearch}>
                  {translate('Найти игрока')}
                </button>
              </div>
            </Empty>
          )
        ) : saved.length ? (
          <MapRows items={saved} />
        ) : (
          <Empty title={translate('Здесь появятся сохранённые карты')}>
            {translate('Открой карту и нажми на закладку.')}
          </Empty>
        )}
      </section>
      <p className="footnote">{translate('Список доступен в этом браузере.')}</p>
    </div>
  );
}
export function ComparisonStart({ field }: { field: RefObject<HTMLInputElement | null> }) {
  const { route, go, recent, favorites } = useApp();
  const second = useRef<HTMLInputElement>(null);
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [target, focus] = useState<0 | 1>(0);
  const [warning, warn] = useState('');
  const refs = [field, second];
  const values = [left, right];
  const setters = [setLeft, setRight];
  const suggestions = [...favorites, ...recent, ...leaders]
    .filter(
      (p, i, arr) =>
        arr.findIndex((x) => x.id === p.id) === i &&
        !values.some((v) =>
          [String(p.id), normalizePlayer(namedPlayer(p.name))].includes(normalizePlayer(validQuery(v))),
        ),
    )
    .slice(0, 5);
  function compare(first = left, other = right) {
    const q = validQuery(first);
    const vs = validQuery(other);
    const invalid = [q, vs].findIndex((v) => !validPlayerName(v));
    if (invalid !== -1) {
      refs[invalid].current?.focus();
      warn(
        [q, vs][invalid] ? 'Проверь ник, ID или ссылку на профиль osu!.' : 'Укажи обоих игроков для сравнения.',
      );
      return;
    }
    if (normalizePlayer(q) === normalizePlayer(vs)) {
      warn('Выбери двух разных игроков.');
      return;
    }
    go({ q, vs, screen: 'comparison' });
  }
  const edit = (index: 0 | 1, value: string) => {
    setters[index](value);
    warn('');
  };
  const select = (index: 0 | 1, value: string) => {
    edit(index, value);
    if (!values[1 - index].trim()) {
      refs[1 - index].current?.focus();
      return;
    }
    compare(index === 0 ? value : left, index === 1 ? value : right);
  };
  return (
    <div className="full-page">
      <div className="page-head">
        <h1>{translate('Сравнение')}</h1>
        <ModeSelect value={route.mode} onChange={(mode) => go({ mode })} />
      </div>
      <section className="panel setup-panel">
        <div className="duo">
          {([0, 1] as const).map((i) => (
            <div className="duo-player" key={i}>
              <strong>{i === 0 ? translate('Первый игрок') : translate('Второй игрок')}</strong>
              <PlayerSearch
                field={refs[i]}
                pair={{
                  value: values[i],
                  edit: (s) => edit(i, s),
                  label: i === 0 ? translate('Первый игрок') : translate('Второй игрок'),
                  focus: () => focus(i),
                }}
                onFind={(s) => select(i, s)}
                placeholder={translate('Ник или ID')}
                compare
              />
            </div>
          ))}
          <Swords size={23} aria-hidden="true" />
          <button className="btn primary" onClick={() => compare()}>
            {translate('Сравнить')}
          </button>
        </div>
        {warning && (
          <p className="pair-warning" role="alert">
            {translate(warning)}
          </p>
        )}
      </section>
      <section className="panel">
        <div className="section-head">
          <h2>{target === 0 ? translate('Выбрать первого игрока') : translate('Выбрать второго игрока')}</h2>
        </div>
        <div className="quick-players">
          {suggestions.map((p) => (
            <button key={p.id} onClick={() => select(target, namedPlayer(p.name))}>
              <Avatar player={p} size={40} />
              <span>{p.name}</span>
              <Country code={p.country} />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export function Comparison() {
  const { route, go, favorites, recent, find } = useApp();
  const { player: a, skills: left, scores: sa } = useProfile();
  const { vs, mode } = route;
  const { profile: other, loading, error, retry } = usePlayer(vs, mode, 0, !!vs, false, true);
  const b = other?.player;
  const suggestions = [...favorites, ...recent, ...leaders]
    .filter((p, i, arr) => p.id !== a.id && arr.findIndex((x) => x.id === p.id) === i)
    .slice(0, 5);
  const enter = (q: string) => go({ vs: q }, true);
  const info = (p: typeof a) => (
    <button className="compare-id" onClick={() => find(String(p.id), mode)}>
      <Avatar player={p} size={54} />
      <span>
        <strong>{p.name}</strong>
        <span>
          <Country code={p.country} />
          {ranked(p.rank)}
        </span>
      </span>
    </button>
  );
  return (
    <div className="full-page">
      <div className="page-head">
        <h1>{translate('Сравнение')}</h1>
        <div className="actions">
          <button className="btn" onClick={() => go({ screen: 'comparison', q: '', vs: '' })}>
            <RotateCcw size={16} />
            {translate('Сменить пару')}
          </button>
          <ModeSelect value={mode} onChange={(m) => go({ mode: m })} />
        </div>
      </div>
      <div className="match-head panel">
        {info(a)}
        <Swords size={24} />
        {b ? (
          <div className="opponent">
            {info(b)}
            <button className="icon ghost" aria-label={translate('Другой соперник')} onClick={() => enter('')}>
              <X size={18} />
            </button>
          </div>
        ) : (
          <PlayerSearch compare onFind={enter} placeholder={translate('Ник второго игрока')} exclude={a.id} />
        )}
      </div>
      {error && <Notice text={error} retry={retry} />}
      {!b && loading ? (
        <Loader rows={5} />
      ) : !b ? (
        <section className="panel">
          <div className="section-head">
            <h2>
              <Swords />
              {translate('Выбрать соперника')}
            </h2>
          </div>
          <div className="quick-players">
            {suggestions.map((p) => (
              <button key={p.id} onClick={() => enter(String(p.id))}>
                <Avatar player={p} size={40} />
                <span>{p.name}</span>
                <Country code={p.country} />
              </button>
            ))}
          </div>
        </section>
      ) : a.id === b.id ? (
        <Empty title={translate('Открыт один и тот же игрок')}>
          <button className="btn" onClick={() => enter('')}>
            {translate('Выбрать другого')}
          </button>
        </Empty>
      ) : (
        <div className="compare-grid">
          <section className="panel comparisons">
            <div className="section-head">
              <h2>{translate('Статистика')}</h2>
            </div>
            {(
              [
                [translate('Мировой ранг'), a.rank, b.rank, true],
                ['PP', a.pp, b.pp],
                [translate('Точность'), a.acc, b.acc],
                [translate('Сыграно игр'), a.plays, b.plays],
                [translate('Часов в игре'), Math.floor(a.hours), Math.floor(b.hours)],
                [translate('Макс. комбо'), a.maxCombo, b.maxCombo],
                [translate('Лучшие PP'), sa[0]?.pp ?? null, other.scores[0]?.pp ?? null],
                [translate('Медалей'), a.medals.length, b.medals.length],
              ] as [string, number | null, number | null, boolean?][]
            ).map(([name, x, y, inv]) => {
              const format = (n: number | null) =>
                n == null ? '—' : inv ? ranked(n) : name === translate('Точность') ? pct(n) : number(n);
              const diff = x != null && y != null ? (x - y) * (inv ? -1 : 1) : 0;
              return (
                <div className="versus" key={name}>
                  <strong className={diff > 0 ? 'lead' : ''}>{format(x)}</strong>
                  <span>{name}</span>
                  <strong className={diff < 0 ? 'lead' : ''}>{format(y)}</strong>
                </div>
              );
            })}
          </section>
          <section className="panel comparisons">
            <div className="section-head">
              <h2>{translate('Навыки')}</h2>
            </div>
            <div className="compare-radar">
              <RadarPlot skills={left.slice(0, 6)} other={other.skills.slice(0, 6)} />
              <div>
                <span className="legend-dot">{a.name}</span>
                <span className="legend-dot dashed">{b.name}</span>
              </div>
            </div>
            {other.fetching && !other.scores.length ? (
              <Wait label={translate('Загружаем результаты')} />
            ) : other.error ? (
              <Notice text={other.error} retry={other.retryScores} />
            ) : (
              left.slice(0, 6).map((s, i) => (
                <div className="versus skill-vs" key={s.key}>
                  <strong>{s.value ?? '—'}</strong>
                  <span>
                    <SkillIcon skill={s.key} size={15} />
                    {s.name}
                  </span>
                  <strong>{other.skills[i]?.value ?? '—'}</strong>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
