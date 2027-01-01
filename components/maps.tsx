'use client';
import { translate } from '@/lib/i18n';

import { csv, duration, number, path, useDelay, useRequest } from '@/lib/client';
import { mean } from '@/lib/skills';
import {
  modeId,
  MODES,
  type Catalogue,
  type MapItem,
  type Page,
  type PlayedMap,
  type TrainingMap,
} from '@/lib/types';
import { Download, Layers3, Search, SlidersHorizontal, Star } from 'lucide-react';
import { useState } from 'react';
import { useApp, useProfile } from './context';
import { Picks } from './practice';
import { Cover, Empty, Loader, Mods, Notice, SaveMap, Tabs, Wait } from './ui';

export function MapRows({ items }: { items: MapItem[] }) {
  const { openMap } = useApp();
  return (
    <div className="map-rows">
      {items.map((m, i) => {
        const t = 'bpm' in m ? (m as TrainingMap) : undefined;
        const seen = 'plays' in m ? (m as PlayedMap) : undefined;
        return (
          <div className="map-row" key={m.mapId + '-' + i}>
            <button className="map-info" onClick={() => openMap(m)}>
              <Cover item={m} />
              <span className="song">
                <strong>{m.title}</strong>
                <span>
                  {m.artist} · {m.version}
                </span>
              </span>
              {t ? (
                <>
                  <Mods mods={t.mods} />
                  <span className="map-bpm">{number(t.bpm)} BPM</span>
                </>
              ) : (
                <span className="map-mode">{MODES[m.mode]}</span>
              )}
              <span className="map-duration">{m.duration ? duration(m.duration) : '—'}</span>
              <span className="sr">
                {number(m.stars, 2)}
                <Star size={13} fill="currentColor" />
              </span>
              {t ? (
                <strong>{number(t.pp)} pp</strong>
              ) : seen ? (
                <strong>
                  {number(seen.plays)} {translate('игр')}
                </strong>
              ) : null}
            </button>
            <SaveMap item={m} />
          </div>
        );
      })}
    </div>
  );
}
function Practice() {
  const { scores, player: p, fetching, skills } = useProfile();
  const { route, go } = useApp();
  const focus = skills.find((s) => s.key === route.focus);
  const catalogue = useRequest<Catalogue>(path('catalogue'));
  const mid = mean((scores.length > 25 ? scores.slice(15, 90) : scores).map((s) => s.modStars ?? s.stars));
  const automatic = mid ? Math.max(1, Math.min(12, Math.floor(mid - 0.95))) : 4;
  const [mod, setMod] = useState('NM');
  const [level, setLevel] = useState<string>('auto');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const [order, sort] = useState('pp');
  const lo = level === 'auto' ? automatic : Number(level);
  const hi = lo >= 12 ? 20 : lo + 1;
  const delayed = useDelay(term.trim(), 400);
  const search = delayed.length > 0;
  const maps = useRequest<Page<TrainingMap>>(
    fetching && !scores.length && level === 'auto' && !search
      ? null
      : path('maps', { mode: p.mode, mods: mod, min: lo, max: hi, q: delayed, page }),
  );
  const items = [...(maps.value?.items ?? [])].sort((a, b) =>
    order === 'bpm'
      ? b.bpm - a.bpm
      : order === 'short'
        ? a.duration - b.duration
        : order === 'long'
          ? b.duration - a.duration
          : b.pp - a.pp,
  );
  return (
    <>
      {catalogue.value && (
        <div className="catalogue-size">
          <span>{translate('Каталог hinai')}</span> <b>{number(catalogue.value.maps)}</b>{' '}
          {translate('сложностей')}
          <span>·</span> <b>{number(catalogue.value.modes[modeId(p.mode)] ?? 0)}</b> {translate('в')}{' '}
          {MODES[p.mode]}
          <span>·</span> <b>{number(catalogue.value.combinations)}</b> {translate('расчётов PP')}
        </div>
      )}
      <div className="filters">
        <label className="field grow">
          <Search size={17} />
          <input
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              setPage(1);
            }}
            maxLength={80}
            type="search"
            placeholder={translate('Название, исполнитель, маппер')}
            aria-label={translate('Поиск карт в каталоге')}
          />
        </label>
        <label className="field">
          <Star size={15} />
          <select
            value={search ? 'any' : level}
            disabled={search}
            aria-label={translate('Диапазон сложности')}
            onChange={(e) => {
              setPage(1);
              setLevel(e.target.value);
            }}
          >
            {search ? (
              <option value="any">{translate('Все сложности')}</option>
            ) : (
              <>
                <option value="auto">
                  {translate('Для тебя ·')} {automatic}–{automatic === 12 ? 20 : automatic + 1}★
                </option>
                {Array.from({ length: 13 }, (_, i) => (
                  <option key={i} value={i}>
                    {i}–{i === 12 ? 20 : i + 1}★
                  </option>
                ))}
              </>
            )}
          </select>
        </label>
        <label className="field">
          <select
            value={mod}
            aria-label={translate('Моды для карт')}
            onChange={(e) => {
              setMod(e.target.value);
              setPage(1);
            }}
          >
            {['NM', 'HD', 'HR', 'DT', 'HDDT', 'HDHR', 'HRDT', 'HDHRDT', 'HT', 'EZ', 'FL'].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <select
            aria-label={translate('Цель тренировки')}
            value={focus?.key ?? ''}
            onChange={(e) => {
              go({ focus: e.target.value }, true);
              setPage(1);
            }}
          >
            <option value="">{translate('Все навыки')}</option>
            {skills.map((s) => (
              <option key={s.key} value={s.key}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <SlidersHorizontal size={16} />
          <select
            value={order}
            onChange={(e) => sort(e.target.value)}
            aria-label={translate('Сортировка страницы карт')}
          >
            <option value="pp">{translate('По PP')}</option>
            <option value="bpm">{translate('По BPM')}</option>
            <option value="short">{translate('Сначала короткие')}</option>
            <option value="long">{translate('Сначала длинные')}</option>
          </select>
        </label>
      </div>
      {focus && !maps.loading && items.length > 0 && delayed === term.trim() && (
        <Picks skill={focus} items={items} />
      )}
      <div className="between footnote">
        <span>
          {search
            ? translate('Поиск по всем сложностям.') + ' '
            : level === 'auto' && mid
              ? translate('Подбор по средней сложности лучших игр.') + ' '
              : ''}
          {translate('PP за SS с выбранными модами. Сортировка в пределах страницы.')}
        </span>
        <strong>{maps.value?.total != null ? number(maps.value.total) + ' ' + translate('карт') : ''}</strong>
      </div>
      {maps.loading || term.trim() !== delayed || (fetching && !scores.length) ? (
        <Loader rows={6} />
      ) : maps.error ? (
        <Notice text={maps.error} retry={maps.retry} />
      ) : items.length ? (
        <MapRows items={items} />
      ) : (
        <Empty title={translate('Карты не найдены')}>
          {translate('Попробуй другие моды или диапазон сложности.')}
        </Empty>
      )}
      <div className="pager">
        <button className="btn" disabled={maps.loading || page === 1} onClick={() => setPage((v) => v - 1)}>
          {translate('Назад')}
        </button>
        <span>
          {translate('Страница')} {page}
        </span>
        <button
          className="btn"
          disabled={maps.loading || !maps.value?.more || page >= 1000}
          onClick={() => setPage((v) => v + 1)}
        >
          {translate('Далее')}
        </button>
      </div>
    </>
  );
}
function MostPlayed() {
  const { player: p, extra } = useProfile();
  const [term, change] = useState('');
  const [sort, order] = useState('count');
  const [mode, filter] = useState('all');
  const [pages, setPages] = useState<PlayedMap[][]>([]);
  const page = pages.length + 1;
  const remote = useRequest<Page<PlayedMap>>(path('played', { id: p.id, page }));
  const data = remote.value;
  const hasMore = data?.more ?? remote.loading;
  const all = [...pages.flat(), ...(data?.items ?? [])];
  const items = [...new Map(all.map((m) => [m.mapId, m])).values()];
  const total = extra?.mapCount ?? p.mapCount;
  const filtered = items
    .filter(
      (m) =>
        (mode === 'all' || m.mode === mode) &&
        [m.mapId, m.title, m.version, m.artist, m.creator]
          .join(' ')
          .toLowerCase()
          .includes(term.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'sr' ? b.stars - a.stars : sort === 'length' ? b.duration - a.duration : b.plays - a.plays,
    );
  return (
    <>
      <div className="filters">
        <label className="field grow">
          <Search size={17} />
          <input
            type="search"
            aria-label={translate('Поиск по загруженным картам')}
            placeholder={translate('Поиск по загруженным картам')}
            value={term}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <label className="field">
          <select
            value={mode}
            onChange={(e) => filter(e.target.value)}
            aria-label={translate('Режим сыгранных карт')}
          >
            <option value="all">{translate('Все режимы')}</option>
            {Object.entries(MODES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <select
            value={sort}
            aria-label={translate('Порядок сыгранных карт')}
            onChange={(e) => order(e.target.value)}
          >
            <option value="count">{translate('По числу игр')}</option>
            <option value="sr">{translate('По сложности')}</option>
            <option value="length">{translate('По длине')}</option>
          </select>
        </label>
        <button
          className="btn"
          disabled={!filtered.length}
          onClick={() =>
            csv('offset-maps-' + p.id + '.csv', [
              [
                'ID',
                translate('Карта'),
                translate('Артист'),
                translate('Сложность'),
                translate('Режим'),
                translate('Звёзды'),
                translate('Игр'),
              ],
              ...filtered.map((m) => [m.mapId, m.title, m.artist, m.version, m.mode, m.stars, m.plays]),
            ])
          }
        >
          <Download />
          CSV
        </button>
      </div>
      <div className="between footnote">
        <span>{translate('Число попыток по отдельным сложностям во всех режимах')}</span>
        <strong>
          {translate('Загружено')} {number(items.length)}
          {total !== null ? ' ' + translate('из') + ' ' + number(total) : ''}
        </strong>
      </div>
      {remote.error && <Notice text={remote.error} retry={remote.retry} />}
      {!items.length && remote.loading ? (
        <Loader rows={5} />
      ) : filtered.length ? (
        <MapRows items={filtered} />
      ) : (
        <Empty title={translate('В выборке нет карт')} />
      )}
      {hasMore && !remote.error && (!total || total > items.length) && (
        <div className="pager">
          <button
            className="btn"
            disabled={remote.loading || !data}
            onClick={() => data && setPages((prev) => [...prev, data.items])}
          >
            {remote.loading ? <Wait label={translate('Загружаем')} /> : translate('Загрузить ещё')}
          </button>
        </div>
      )}
    </>
  );
}
export function MapsPage() {
  const { saved } = useApp();
  const [tab, choose] = useState<'train' | 'played' | 'saved'>('train');
  return (
    <section className="panel detailed">
      <div className="section-head wrap">
        <h2>
          <Layers3 />
          {translate('Карты')}
        </h2>
        <Tabs
          value={tab}
          onChange={choose}
          label={translate('Вид карт')}
          labels={{
            train: translate('Тренировка'),
            played: translate('Сыгранные'),
            saved: translate('Избранное'),
          }}
        />
      </div>
      {tab === 'train' ? (
        <Practice />
      ) : tab === 'played' ? (
        <MostPlayed />
      ) : saved.length ? (
        <MapRows items={saved} />
      ) : (
        <Empty title={translate('Здесь появятся сохранённые карты')}>
          {translate('Нажми на закладку рядом с картой.')}
        </Empty>
      )}
    </section>
  );
}
