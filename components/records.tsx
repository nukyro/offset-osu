'use client';
import { translate } from '@/lib/i18n';

import { csv, number, path, shortDate, stamp, useDelay, useRequest } from '@/lib/client';
import { modText } from '@/lib/skills';
import { LISTS, type MapItem, type OldScore } from '@/lib/types';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  History,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useApp, useProfile } from './context';
import { Cover, Empty, Loader, Mods, Notice, ScoreGrade, Tabs } from './ui';

const batch = 25;
export function RecordHistory() {
  const { player: p } = useProfile();
  const { list, openMap } = useApp();
  const records = useRequest<OldScore[]>(path('records', { id: p.id, mode: p.mode }));
  const all = records.value;
  const [mod, filter] = useState('');
  const [term, change] = useState('');
  const [year, choose] = useState('');
  const [sort, order] = useState('new');
  const [page, go] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const flip = (n: number) => {
    go(n);
    listRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  };
  const mods = useMemo(() => [...new Set(all?.map((r) => modText(r.mods)))].sort(), [all]);
  const selection = useMemo(
    () => all?.filter((r) => (!mod || mod === modText(r.mods)) && String(r.mapId).includes(term.trim())) ?? [],
    [all, term, mod],
  );
  const years = useMemo(() => {
    const rows = new Map<string, number>();
    for (const s of selection) {
      const key = s.date.slice(0, 4);
      rows.set(key, Math.max(rows.get(key) ?? 0, s.pp));
    }
    return Array.from(rows);
  }, [selection]);
  const ceiling = Math.max(1, ...years.map(([, v]) => v));
  const items = useMemo(
    () =>
      selection
        .filter((r) => !year || r.date.startsWith(year))
        .sort((a, b) =>
          sort === 'pp'
            ? b.pp - a.pp
            : sort === 'old'
              ? a.date.localeCompare(b.date)
              : b.date.localeCompare(a.date),
        ),
    [selection, year, sort],
  );
  const total = Math.ceil(items.length / batch);
  const slice = items.slice(batch * page, batch * (page + 1));
  const ids = [...new Set(slice.map((s) => s.mapId))].join(',');
  const delayed = useDelay(ids, 220);
  const names = useRequest<MapItem[]>(ids && ids === delayed ? path('names', { ids, mode: p.mode }) : null);
  const meta = new Map(names.value?.map((r) => [r.mapId, r]));
  const chooseYear = (y: string) => {
    go(0);
    choose(y === year ? '' : y);
  };
  const clear = () => {
    go(0);
    filter('');
    change('');
    choose('');
  };
  function save() {
    csv('offset-tops-' + p.id + '-' + p.mode + '.csv', [
      [
        translate('Дата UTC'),
        translate('ID карты'),
        translate('Моды'),
        translate('Оценка'),
        translate('PP в архиве'),
        translate('Счёт'),
        translate('Карта в osu!'),
      ],
      ...items.map((s) => [
        s.date,
        s.mapId,
        modText(s.mods),
        s.grade,
        s.pp,
        s.score,
        'https://osu.ppy.sh/beatmaps/' + s.mapId,
      ]),
    ]);
  }
  return (
    <section className="panel detailed records">
      <div className="section-head wrap">
        <h2>
          <History />
          {translate('История топов')}
        </h2>
        <button className="btn" onClick={save} disabled={!items.length}>
          <Download />
          CSV
        </button>
      </div>
      <Tabs value="records" labels={LISTS} onChange={list} label={translate('Типы результатов')} />
      {records.loading ? (
        <Loader rows={6} />
      ) : records.error ? (
        <Notice text={records.error} retry={records.retry} />
      ) : !all?.length ? (
        <Empty title={translate('Нет старых топов в osu!track')}>
          {translate('offset! сохраняет результаты с первого просмотра.')}{' '}
          <button className="text-btn" onClick={() => list('archive')}>
            {translate('Открыть архив')}
          </button>
        </Empty>
      ) : (
        <>
          <div className="between records-intro">
            <h3>{translate('Лучшие PP за год')}</h3>
            <span>
              {number(all.length)} {translate('результатов ·')} {number(new Set(all.map((s) => s.mapId)).size)}{' '}
              {translate('карт')}
            </span>
          </div>
          {!!years.length && (
            <div className="record-years" role="group" aria-label={translate('Фильтр по году')}>
              {years.map(([y, v]) => (
                <button
                  key={y}
                  aria-pressed={y === year}
                  aria-label={y + ' · ' + number(v, 2) + ' pp'}
                  title={y + ' · ' + number(v, 2) + ' pp'}
                  onClick={() => chooseYear(y)}
                >
                  <b>{number(v)}</b>
                  <i style={{ height: Math.max(3, (86 * v) / ceiling) }} />
                  <span>
                    <span className="century">{y.slice(0, 2)}</span>
                    {y.slice(2)}
                  </span>
                </button>
              ))}
            </div>
          )}
          <p className="footnote">
            {translate(
              'Нажми на год, чтобы отфильтровать игры. osu!track хранит попавшие в топ результаты, в том числе выбывшие. Архивные PP могут отличаться от сегодняшних после пересчётов.',
            )}
          </p>
          <div className="filters">
            <label className="field grow">
              <Search size={16} />
              <input
                value={term}
                onChange={(e) => {
                  change(e.target.value.replace(/\D/g, '').slice(0, 10));
                  go(0);
                }}
                inputMode="numeric"
                type="search"
                aria-label={translate('ID карты в истории')}
                placeholder={translate('ID карты')}
              />
            </label>
            <label className="field">
              <select
                value={year}
                aria-label={translate('Год результата')}
                onChange={(e) => chooseYear(e.target.value)}
              >
                <option value="">{translate('Все годы')}</option>
                {[...new Set(all.map((s) => s.date.slice(0, 4)))].reverse().map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <select
                value={mod}
                aria-label={translate('Моды в истории топов')}
                onChange={(e) => {
                  filter(e.target.value);
                  go(0);
                }}
              >
                <option value="">{translate('Все моды')}</option>
                {mods.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <SlidersHorizontal size={15} />
              <select
                value={sort}
                aria-label={translate('Сортировка истории топов')}
                onChange={(e) => {
                  order(e.target.value);
                  go(0);
                }}
              >
                <option value="new">{translate('Сначала новые')}</option>
                <option value="old">{translate('Сначала старые')}</option>
                <option value="pp">{translate('По PP')}</option>
              </select>
            </label>
          </div>
          <div className="between footnote">
            <span>
              {records.stale ? translate('Снимок ·') + ' ' : ''}osu!track · {stamp(records.at ?? 0)}
            </span>
            <strong>
              {translate('Найдено')} {number(items.length)}
            </strong>
          </div>
          {names.error && (
            <Notice
              text={translate('Названия карт временно недоступны. Ссылки на osu! открываются по ID.')}
              retry={names.retry}
            />
          )}
          {!items.length ? (
            <Empty title={translate('Нет записей по этим условиям')}>
              <button className="text-btn" onClick={clear}>
                {translate('Сбросить фильтры')}
              </button>
            </Empty>
          ) : (
            <>
              <div className="record-list" ref={listRef}>
                {slice.map((s) => {
                  const m = meta.get(s.mapId);
                  const key = s.date + '-' + s.mapId + '-' + s.score;
                  return (
                    <div key={key} className="record-row">
                      <time dateTime={s.date} title={stamp(s.date)}>
                        {shortDate(s.date)}
                      </time>
                      {m ? (
                        <button className="record-map" onClick={() => openMap(m)}>
                          <Cover item={m} />
                          <span className="song">
                            <strong>{m.title}</strong>
                            <span>
                              {m.artist} · {m.version}
                            </span>
                          </span>
                        </button>
                      ) : (
                        <a
                          className="record-map"
                          href={'https://osu.ppy.sh/beatmaps/' + s.mapId}
                          rel="noreferrer"
                          target="_blank"
                        >
                          {translate('Карта #')}
                          {s.mapId} <ExternalLink size={15} />
                        </a>
                      )}
                      <Mods mods={s.mods} />
                      <ScoreGrade grade={s.grade} />
                      <span className="record-score">{number(s.score)}</span>
                      <strong>
                        {number(s.pp, 1)} <small>pp</small>
                      </strong>
                    </div>
                  );
                })}
              </div>
              {total > 1 && (
                <div className="pager">
                  <button
                    className="btn"
                    disabled={page === 0}
                    aria-label={translate('Предыдущая страница истории')}
                    onClick={() => flip(page - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <span>
                    {page + 1} {translate('из')} {total}
                  </span>
                  <button
                    className="btn"
                    aria-label={translate('Следующая страница истории')}
                    disabled={page + 1 >= total}
                    onClick={() => flip(page + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
