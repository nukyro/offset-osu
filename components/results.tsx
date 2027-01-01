'use client';
import { translate } from '@/lib/i18n';

import { csv, number, path, useRequest } from '@/lib/client';
import { labels } from '@/lib/hit-counts';
import { modText } from '@/lib/skills';
import { LISTS, type ListType, type Page, type Play } from '@/lib/types';
import { Download, ListMusic, Search, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp, useProfile } from './context';
import { Empty, Loader, Notice, ScoreRow, Tabs, Wait } from './ui';

import { RecordHistory } from './records';

export function ResultsPage() {
  const { listType } = useApp();
  return listType === 'records' ? <RecordHistory /> : <ScoreList kind={listType} />;
}
function ScoreList({ kind }: { kind: ListType }) {
  const { player: p, scores, fetching, error, retryScores, more, extra } = useProfile();
  const { list, progress } = useApp();
  const [q, change] = useState('');
  const [sort, order] = useState('default');
  const [mod, filter] = useState('all');
  const [grade, gradeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [limit, expand] = useState(25);
  const [older, setOlder] = useState<Play[][]>([]);
  const secondary = useRequest<Page<Play>>(
    kind === 'best' && page === 1 ? null : path('scores', { kind, id: p.id, mode: p.mode, page }),
    progress,
  );
  const pageData = secondary.value;
  const nextPage = () => {
    if (pageData) setOlder((prev) => [...prev, pageData.items]);
    setPage((current) => current + 1);
  };
  const busy = kind === 'best' && page === 1 ? fetching : secondary.loading;
  const warning = kind === 'best' && page === 1 ? error : secondary.error;
  const moreAvailable = kind === 'best' && page === 1 ? more : pageData?.more;
  const retry = kind === 'best' && page === 1 ? retryScores : secondary.retry;
  const loaded = useMemo(() => {
    const raw = [...(kind === 'best' ? scores : []), ...older.flat(), ...(pageData?.items ?? [])];
    return [...new Map(raw.map((s) => [s.mapId + '@' + s.date, s])).values()];
  }, [scores, older, kind, pageData]);
  const mods = [...new Set(loaded.flatMap((s) => (s.mods.length ? s.mods : ['NM'])))].sort();
  const grades = [...new Set(loaded.map((s) => s.grade))].sort();
  const req = q.toLowerCase().trim();
  const items = loaded
    .filter(
      (s) =>
        (grade === 'all' || s.grade === grade) &&
        (mod === 'all' || (mod === 'NM' ? !s.mods.length : s.mods.includes(mod))) &&
        [s.title, s.artist, s.creator, s.version, s.mapId, modText(s.mods)].join(' ').toLowerCase().includes(req),
    )
    .sort((a, b) => {
      if (sort === 'pp') return (b.pp ?? 0) - (a.pp ?? 0);
      if (sort === 'acc') return b.acc - a.acc;
      if (sort === 'new' || (sort === 'default' && kind === 'recent')) return b.date.localeCompare(a.date);
      if (sort === 'old') return a.date.localeCompare(b.date);
      if (sort === 'sr') return (b.modStars ?? b.stars) - (a.modStars ?? a.stars);
      if (sort === 'bpm') return b.bpm - a.bpm;
      return 0;
    });
  const total =
    kind === 'best'
      ? extra?.bestCount
      : kind === 'firsts'
        ? extra?.firstCount
        : kind === 'pinned'
          ? extra?.pinnedCount
          : kind === 'archive'
            ? pageData?.total
            : null;
  const exportCsv = () =>
    csv('offset-' + p.id + '-' + p.mode + '-' + kind + '.csv', [
      [
        'ID',
        translate('Карта'),
        translate('Артист'),
        translate('Сложность'),
        translate('Дата UTC'),
        translate('Оценка'),
        translate('Моды'),
        'PP',
        translate('Взвешенные PP'),
        translate('Точность %'),
        translate('Комбо'),
        translate('Промахи'),
        translate('Базовые звёзды'),
        translate('Звёзды с модами'),
        'BPM',
        translate('Счёт'),
        translate('ID результата'),
        ...labels[p.mode]
          .slice(0, -1)
          .filter(Boolean)
          .map((s) => translate(s)),
        translate('Концы слайдеров'),
        translate('Всего концов'),
        translate('Тики слайдеров'),
        translate('Всего тиков'),
        translate('Срывы комбо'),
        translate('Бонусные удары'),
      ],
      ...items.map((s) => [
        s.mapId,
        s.title,
        s.artist,
        s.version,
        s.date,
        s.grade,
        modText(s.mods),
        s.pp,
        s.weight,
        +s.acc.toFixed(4),
        s.combo,
        s.miss,
        s.stars,
        s.modStars ?? null,
        s.bpm,
        s.score,
        s.scoreId,
        ...s.hits.slice(0, -1).filter((_, i) => labels[p.mode][i]),
        ...(s.sliderTails ?? [null, null]),
        ...(s.sliderTicks ?? [null, null]),
        s.comboBreaks ?? null,
        s.drumBonus ?? null,
      ]),
    ]);
  return (
    <section className="panel detailed">
      <div className="section-head wrap">
        <h2>
          <ListMusic />
          {translate('Результаты')}
        </h2>
        <button className="btn" onClick={exportCsv} disabled={!items.length}>
          <Download />
          CSV
        </button>
      </div>
      <Tabs value={kind} labels={LISTS} onChange={list} label={translate('Типы результатов')} />
      <div className="filters">
        <label className="field grow">
          <Search size={18} />
          <input
            type="search"
            aria-label={translate('Фильтр результатов')}
            placeholder={translate('Карта, исполнитель, сложность или ID')}
            value={q}
            onChange={(e) => {
              change(e.target.value);
              expand(25);
            }}
          />
        </label>
        <label className="field">
          <select
            value={mod}
            onChange={(e) => {
              filter(e.target.value);
              expand(25);
            }}
            aria-label={translate('Мод результата')}
          >
            <option value="all">{translate('Все моды')}</option>
            {mods.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <select
            value={grade}
            onChange={(e) => {
              gradeFilter(e.target.value);
              expand(25);
            }}
            aria-label={translate('Оценка результата')}
          >
            <option value="all">{translate('Все оценки')}</option>
            {grades.map((s) => (
              <option key={s} value={s}>
                {s.replace('X', 'SS')}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <SlidersHorizontal size={16} />
          <select
            value={sort}
            onChange={(e) => order(e.target.value)}
            aria-label={translate('Сортировка результатов')}
          >
            <option value="default">{translate('По умолчанию')}</option>
            <option value="pp">{translate('По PP')}</option>
            <option value="acc">{translate('По точности')}</option>
            <option value="new">{translate('Сначала новые')}</option>
            <option value="old">{translate('Сначала старые')}</option>
            <option value="sr">{translate('По звёздам')}</option>
            <option value="bpm">{translate('По BPM')}</option>
          </select>
        </label>
      </div>
      <div className="between footnote">
        <span>
          {kind === 'archive'
            ? translate('Архив пополняется при загрузке результатов. Один результат учитывается один раз.')
            : kind === 'recent'
              ? translate('Последние доступные попытки за сутки, включая неудачные.')
              : translate('Фильтры и CSV применяются к загруженным играм.')}
        </span>
        <strong>
          {translate('Загружено')} {number(loaded.length)}
          {total != null ? ' ' + translate('из') + ' ' + number(total) : ''}
        </strong>
      </div>
      {warning && <Notice text={warning} retry={retry} />}
      {busy && !loaded.length ? (
        <Loader rows={6} />
      ) : items.length ? (
        <div className="plays result-list">
          {items.slice(0, limit).map((s, i) => (
            <ScoreRow play={s} key={s.scoreId + '-' + s.date} index={i + 1} />
          ))}
        </div>
      ) : (
        !warning && (
          <Empty title={translate('Нет подходящих результатов')}>
            {loaded.length ? (
              <button
                className="text-btn"
                onClick={() => {
                  filter('all');
                  change('');
                  gradeFilter('all');
                }}
              >
                {translate('Сбросить фильтры')}
              </button>
            ) : (
              translate('В этом режиме пока нет игр в выбранном разделе.')
            )}
          </Empty>
        )
      )}
      {items.length > limit || moreAvailable || (busy && loaded.length > 0) ? (
        <div className="pager">
          <button
            className="btn"
            disabled={busy}
            onClick={() => {
              if (items.length <= limit && moreAvailable) nextPage();
              expand(limit + 25);
            }}
          >
            {busy ? (
              <Wait label={translate('Загрузка')} />
            ) : items.length > limit ? (
              translate('Показать ещё') + ' ' + Math.min(25, items.length - limit)
            ) : (
              translate('Загрузить ещё')
            )}
          </button>
          {items.length > limit && moreAvailable && (
            <button className="text-btn" disabled={busy} onClick={nextPage}>
              {translate('Загрузить следующую сотню')}
            </button>
          )}
        </div>
      ) : null}
    </section>
  );
}
