'use client';
import { translate, locale } from '@/lib/i18n';

import { calendar, csv, duration, number, pct, ranked, shortDate, stamp } from '@/lib/client';
import { profileLabels, sumHits } from '@/lib/hit-counts';
import { mean, modStats } from '@/lib/skills';
import { overviewPP } from '@/lib/performance';
import { series } from '@/lib/trend';
import { type Metric } from '@/lib/types';
import {
  Award,
  CalendarDays,
  ChartColumnIncreasing,
  ChevronRight,
  Download,
  Gamepad2,
  Gauge,
  History,
  Layers,
  Medal,
  Radar,
  ScanLine,
  Search,
  Target,
  Trophy,
  UserRound,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ActivityCalendar } from './activity';
import { SkillIcon, SkillPanel, TrendChart } from './charts';
import { useApp, useProfile } from './context';
import { MapsPage } from './maps';
import { Overview } from './profile';
import { ResultsPage } from './results';
import { Empty, Help, Loader, Notice, ScoreGrade, StatList, Tabs, Wait } from './ui';

export function Sections() {
  const { route, listType } = useApp();
  switch (route.section) {
    case 'skills':
      return <SkillPage />;
    case 'history':
      return <ProgressPage />;
    case 'medals':
      return <Medals />;
    case 'details':
      return <Stats />;
    case 'scores':
      return <ResultsPage key={listType} />;
    case 'maps':
      return <MapsPage />;
    default:
      return <Overview />;
  }
}
function SkillPage() {
  const { openSkill, about, go } = useApp();
  const { scores, player: p, coverage, skills, analyze, mapError, analyzing, fetching } = useProfile();
  const mods = modStats(scores);
  return (
    <div className="stack">
      <div className="chart-grid">
        <SkillPanel />
        <section className="panel deep">
          <div className="section-head">
            <h2>
              <ScanLine />
              {translate('Разбор карт')}
            </h2>
            <Help onClick={about} />
          </div>
          <p>
            {translate(
              'Проверяем плотность нот, интервалы, смены ритма и расстояния между объектами. Для остальных карт используем параметры сложности.',
            )}
          </p>
          <div className="between">
            <span>{translate('Прочитано разметок')}</span>
            <strong>
              {coverage} / {scores.length}
            </strong>
          </div>
          <div className="bar">
            <span style={{ width: (coverage / Math.max(1, scores.length)) * 100 + '%' }} />
          </div>
          <div className="actions">
            {coverage < scores.length && (
              <button className="btn primary" disabled={analyzing || fetching} onClick={() => analyze(100)}>
                {analyzing ? <Wait label={translate('Идёт анализ')} /> : translate('Разобрать весь топ')}
              </button>
            )}
            <button className="btn" onClick={() => go({ section: 'maps' }, true)}>
              {translate('Карты для тренировки')}
            </button>
          </div>
          {mapError && <p className="muted">{translate(mapError)}</p>}
        </section>
      </div>
      <section className="panel detailed">
        <div className="section-head">
          <h2>
            <Radar />
            {translate('Навыки и паттерны')}
          </h2>
          <Help onClick={about} />
        </div>
        <div className="skill-table">
          {skills.map((s) => (
            <button key={s.key} onClick={() => openSkill(s)}>
              <SkillIcon skill={s.key} size={20} />
              <strong>{s.name}</strong>
              <span>{s.hint}</span>
              <span>
                {s.n} {translate('игр')}
              </span>
              <b>{s.value ?? '—'}</b>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      </section>
      {!!scores.length && (
        <>
          <section className="panel detailed">
            <div className="section-head">
              <h2>
                <Gauge />
                {translate('Параметры топа')}
              </h2>
            </div>
            <div className="quick-values">
              <span>
                <strong>{number(mean(scores.map((s) => s.bpm)), 1)}</strong>
                {translate('Средний BPM')}
              </span>
              <span>
                <strong>{duration(Math.round(mean(scores.map((s) => s.duration))))}</strong>
                {translate('Средняя длина')}
              </span>
              <span>
                <strong>{number(mean(scores.map((s) => s.od)), 2)}</strong>
                {translate('Средний OD')}
              </span>
              <span>
                <strong>{pct((100 * scores.filter((s) => s.fc).length) / scores.length)}</strong>
                {translate('Доля FC')}
              </span>
              <span>
                <strong>{pct((100 * scores.filter((s) => s.miss === 0).length) / scores.length)}</strong>
                {translate('Без промахов')}
              </span>
            </div>
          </section>
          <section className="panel detailed">
            <div className="section-head">
              <h2>
                <Layers />
                {translate('Результаты по модам')}
              </h2>
            </div>
            <div className="mod-table">
              <div className="row-labels">
                <span>{translate('Моды')}</span>
                <span>{translate('Игр')}</span>
                <span>{translate('Точность')}</span>
                <span>{translate('Вклад в PP')}</span>
              </div>
              {mods.map((m) => (
                <div key={m.name}>
                  <strong>{m.name}</strong>
                  <span>{m.count}</span>
                  <span>{pct(m.acc)}</span>
                  <span>{number(m.pp, 1)} pp</span>
                </div>
              ))}
            </div>
            <p className="footnote">
              {translate('Вклад — сумма PP с весом в загруженном топе')} {p.name}
              {translate('. Бонусные PP сюда не входят.')}
            </p>
          </section>
        </>
      )}
    </div>
  );
}
function HighlightsPP() {
  const { player, track, tracking } = useProfile();
  const { list } = useApp();
  const stats = overviewPP(series(player, track, 'pp', 'all'));
  if (!stats && tracking) return null;
  return (
    <section className="panel detailed history-highlights">
      <div className="section-head wrap">
        <h2>
          <Trophy />
          {translate('Рекорды профиля')}
        </h2>
        <button className="btn" onClick={() => list('records')}>
          <History />
          {translate('История топов')}
        </button>
      </div>
      {stats ? (
        <>
          <div className="quick-values">
            <span>
              {translate('Первый замер')}
              <strong>{number(stats.first.v, 1)} pp</strong>
              {shortDate(stats.first.t)}
            </span>
            <span>
              {translate('Максимум PP')}
              <strong>{number(stats.peak.v, 1)} pp</strong>
              {shortDate(stats.peak.t)}
            </span>
            {stats.gain && (
              <span>
                {translate('Лучший прирост за день')}
                <strong>+{number(stats.gain.value, 1)} pp</strong>
                {shortDate(stats.gain.t)}
              </span>
            )}
            <span>
              {translate('За всё время наблюдений')}
              <strong>
                {stats.diff > 0 ? '+' : ''}
                {number(stats.diff, 1)} pp
              </strong>
              {shortDate(stats.last.t)}
            </span>
          </div>
          <p className="footnote">
            {translate(
              'Сравниваем доступные снимки профиля. Прирост за день считаем только между соседними датами UTC. Изменения могут включать пересчёты PP.',
            )}
          </p>
        </>
      ) : (
        <p className="footnote">
          {translate(
            'Для расчёта прироста нужны снимки хотя бы за два дня. Старые результаты могут быть доступны в истории топов.',
          )}
        </p>
      )}
    </section>
  );
}
function ProgressPage() {
  const { player: p, track, extra, extraError, retryExtra, historyLoading } = useProfile();
  const [metric, set] = useState<'monthly' | 'watched'>('monthly');
  const [period, choose] = useState<'year' | 'two' | 'all'>('two');
  const [highlight, mark] = useState<number | null>(null);
  const data = extra?.[metric]?.length ? extra[metric] : p[metric];
  const rows = data.slice(period === 'all' ? 0 : period === 'year' ? -12 : -24);
  const peak = Math.max(1, ...rows.map((r) => r[1]));
  const current = rows[highlight ?? rows.length - 1] ?? rows.at(-1);
  const when = (d: string) =>
    new Date(d)
      .toLocaleDateString(locale(), { month: 'short', year: 'numeric', timeZone: 'UTC' })
      .replace(' г.', '');
  const download = () => {
    const cols: Metric[] = ['pp', 'rank', 'acc', 'plays', 'score', 'sr'];
    const values = cols.map((key) => new Map(series(p, track, key, 'all').map((d) => [d.t, d.v])));
    const keys = [...new Set(values.flatMap((m) => [...m.keys()]))].sort((a, b) => a - b);
    csv('offset-progress-' + p.id + '.csv', [
      [
        translate('Дата UTC'),
        'PP',
        translate('Ранг'),
        translate('Точность'),
        translate('Игры'),
        translate('Рейтинговый счёт'),
        translate('Ранг по счёту'),
      ],
      ...keys.map((t) => [new Date(t).toISOString().slice(0, 10), ...values.map((m) => m.get(t) ?? null)]),
    ]);
  };
  return (
    <div className="stack">
      <TrendChart wide />
      <HighlightsPP />
      <ActivityCalendar />
      <section className="panel detailed monthly">
        <div className="section-head wrap">
          <h2>
            <ChartColumnIncreasing />
            {translate('Активность по месяцам')}
          </h2>
          <Tabs
            value={period}
            labels={{ year: translate('12 мес.'), two: translate('24 мес.'), all: translate('Всё') }}
            label={translate('Период активности')}
            onChange={(v) => {
              choose(v);
              mark(null);
            }}
          />
        </div>
        <div className="between chart-bar-head">
          <Tabs
            value={metric}
            labels={{ monthly: translate('Игры'), watched: translate('Просмотры реплеев') }}
            label={translate('Метрика активности')}
            onChange={(v) => {
              set(v);
              mark(null);
            }}
          />
          {current && (
            <span>
              {when(current[0])} <strong>{number(current[1])}</strong>
            </span>
          )}
        </div>
        {rows.length ? (
          <>
            <div className="histogram months" onPointerLeave={() => mark(null)}>
              {rows.map(([d, v], i) => (
                <button
                  key={d}
                  onPointerEnter={() => mark(i)}
                  onFocus={() => mark(i)}
                  onClick={() => mark(i)}
                  aria-label={when(d) + ' · ' + v}
                  title={when(d) + ' · ' + number(v)}
                >
                  <i style={{ height: Math.max(0.6, (v / peak) * 100) + '%' }} />
                </button>
              ))}
            </div>
            <div className="between muted">
              <span>{when(rows[0][0])}</span>
              <span>{when(rows[rows.length - 1][0])}</span>
            </div>
          </>
        ) : historyLoading ? (
          <Loader />
        ) : extraError ? (
          <Notice text={extraError} retry={retryExtra} />
        ) : (
          <Empty title={translate('Нет помесячных данных')} />
        )}
        <p className="footnote">
          {translate(
            'Суммарные значения профиля по всем режимам. Доступны только месяцы, для которых osu! вернул данные.',
          )}
        </p>
      </section>
      <section className="panel detailed">
        <div className="section-head wrap">
          <h2>
            <History />
            {translate('Архив наблюдений')}
          </h2>
          <button className="btn" onClick={download}>
            <Download />
            {translate('Скачать CSV')}
          </button>
        </div>
        <div className="quick-values">
          <span>
            <strong>{number(track?.tracked ?? 0)}</strong>
            {translate('Дней в osu!track')}
          </span>
          <span>
            <strong>{number(track?.local ?? 0)}</strong>
            {translate('Дней в offset!')}
          </span>
          <span>
            <strong>{ranked(track?.scoreRank ?? null)}</strong>
            {translate('Ранг по счёту')}
          </span>
          <span>
            <strong>{ranked(p.peak)}</strong>
            {translate('Лучший ранг по PP')}
          </span>
        </div>
        <p className="footnote">
          {translate(
            'При каждом обновлении offset! сохраняет последнюю точку дня. История до первого посещения зависит от внешних источников.',
          )}
        </p>
      </section>
    </div>
  );
}
function Medals() {
  const { player: p } = useProfile();
  const { modal } = useApp();
  const [query, search] = useState('');
  const [category, select] = useState('all');
  const [order, set] = useState('new');
  const filtered = p.medals
    .filter(
      (m) =>
        (category === 'all' || m.group === category) &&
        (m.name + ' ' + m.info).toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      order === 'rare'
        ? (a.percent ?? 101) - (b.percent ?? 101)
        : order === 'old'
          ? a.date.localeCompare(b.date)
          : b.date.localeCompare(a.date),
    );
  return (
    <div className="stack">
      <section className="panel detailed">
        <div className="section-head wrap">
          <h2>
            <Medal />
            {translate('Медали')}{' '}
            <small>
              {p.medals.length}
              {p.medalTotal ? ' / ' + p.medalTotal : ''}
            </small>
          </h2>
        </div>
        <div className="filters">
          <label className="field grow">
            <Search size={17} />
            <input
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder={translate('Поиск медалей')}
              aria-label={translate('Поиск медалей')}
              type="search"
            />
          </label>
          <label className="field">
            <select
              aria-label={translate('Категория медали')}
              value={category}
              onChange={(e) => select(e.target.value)}
            >
              <option value="all">{translate('Все категории')}</option>
              {[...new Set(p.medals.map((m) => m.group))].filter(Boolean).map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <select aria-label={translate('Порядок медалей')} value={order} onChange={(e) => set(e.target.value)}>
              <option value="new">{translate('Сначала новые')}</option>
              <option value="old">{translate('Сначала старые')}</option>
              <option value="rare">{translate('Сначала редкие')}</option>
            </select>
          </label>
        </div>
        {filtered.length ? (
          <div className="medal-grid">
            {filtered.map((m) => (
              <button
                key={m.id}
                onClick={() =>
                  modal(
                    m.name,
                    <div className="medal-detail">
                      {m.image && <img src={m.image} alt="" width={96} height={96} />}
                      <h3>{m.group}</h3>
                      <p>{m.info}</p>
                      <StatList
                        items={[
                          [translate('Получена'), calendar(m.date)],
                          [
                            translate('Доля игроков'),
                            m.percent == null ? '—' : number(m.percent, m.percent < 0.01 ? 5 : 2) + '%',
                          ],
                        ]}
                      />
                    </div>,
                  )
                }
              >
                {m.image ? (
                  <img width={68} height={68} src={m.image} alt="" loading="lazy" />
                ) : (
                  <Medal size={56} />
                )}
                <strong>{m.name}</strong>
                <span>{shortDate(m.date)}</span>
              </button>
            ))}
          </div>
        ) : (
          <Empty title={translate('Медали не найдены')} />
        )}
      </section>
      {p.badges.length > 0 && (
        <section className="panel detailed">
          <div className="section-head">
            <h2>
              <Award />
              {translate('Значки профиля')} <small>{p.badges.length}</small>
            </h2>
          </div>
          <div className="badges">
            {p.badges.map((b, i) => (
              <div key={i}>
                {b.image && <img loading="lazy" height={42} width={87} src={b.image} alt="" />}
                <span>
                  {b.name}
                  <small>{calendar(b.date)}</small>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
function Stats() {
  const { player: p, track, extra, stale, scores } = useProfile();
  const names = profileLabels(p.mode);
  const hitSummary = sumHits(scores, p.mode);
  const { about } = useApp();
  const profile: [string, ReactNode][] = [
    ['ID', p.id],
    [translate('Регистрация'), calendar(p.joined)],
    [
      translate('Был в сети'),
      p.online && !stale ? translate('В сети') : p.lastVisit ? stamp(p.lastVisit) : translate('Скрыто'),
    ],
    [translate('Уровень'), p.level + ' · ' + p.progress + '%'],
    [translate('Титул'), p.title || '—'],
    [translate('Команда'), p.team || '—'],
    [translate('Подписчики'), number(p.followers)],
    [
      translate('Стиль игры'),
      p.playStyle
        .map(
          (s) =>
            (
              ({
                mouse: translate('Мышь'),
                keyboard: translate('Клавиатура'),
                tablet: translate('Планшет'),
                touch: translate('Сенсор'),
              }) as Record<string, string>
            )[s] || s,
        )
        .join(', ') || '—',
    ],
    [translate('Предыдущие ники'), p.pastNames.join(', ') || '—'],
    ['Kudosu', p.kudosu],
  ];
  const totals: [string, ReactNode][] = [
    [translate('Пиковый ранг'), ranked(p.peak) + (p.peakAt ? ' · ' + shortDate(p.peakAt) : '')],
    [translate('Ранг по счёту'), ranked(track?.scoreRank ?? null)],
    [translate('Лучший по счёту'), ranked(track?.scorePeak ?? null)],
    [translate('Рейтинговый счёт'), number(p.score)],
    [translate('Общий счёт'), number(p.totalScore)],
    [translate('Всего попаданий'), number(p.totalHits)],
    [translate('Макс. комбо'), number(p.maxCombo) + '×'],
    [translate('Просмотры реплеев'), number(p.views)],
    [translate('Первых мест'), extra?.firstCount ?? '—'],
    [translate('Сыграно карт, все режимы'), extra?.mapCount ?? p.mapCount ?? '—'],
  ];
  return (
    <div className="stack">
      <div className="chart-grid">
        <section className="panel detailed">
          <div className="section-head">
            <h2>
              <UserRound />
              {translate('Профиль')}
            </h2>
          </div>
          <StatList items={profile} />
        </section>
        <section className="panel detailed">
          <div className="section-head">
            <h2>
              <Trophy />
              {translate('Показатели')}
            </h2>
            <Help onClick={about} />
          </div>
          <StatList items={totals} />
        </section>
      </div>
      <section className="panel detailed">
        <div className="section-head">
          <h2>
            <Award />
            {translate('Оценки за всё время')}
          </h2>
        </div>
        <div className="quick-values">
          {['ssh', 'ss', 'sh', 's', 'a'].map((k, i) => (
            <span key={k}>
              <ScoreGrade grade={['XH', 'X', 'SH', 'S', 'A'][i]} />
              <strong>{number(p.grades[k] ?? 0)}</strong>
              {k.endsWith('h') ? translate('Серебряные') : translate('Обычные')}
            </span>
          ))}
        </div>
      </section>
      <section className="panel detailed">
        <div className="section-head">
          <h2>
            <Target />
            {translate('Попадания за всё время')}
          </h2>
        </div>
        <div className="quick-values">
          {p.hitCounts.map(
            (n, i) =>
              names[i] && (
                <span key={i}>
                  <strong>{number(n)}</strong>
                  {translate(names[i])}
                </span>
              ),
          )}
        </div>
      </section>
      {!!scores.length && (
        <section className="panel detailed">
          <div className="section-head">
            <h2>
              <Target />
              {translate('Попадания в топе')}
            </h2>
          </div>
          <div className="quick-values">
            {hitSummary.map(({ count, name }) => (
              <span key={name}>
                <strong>{number(count)}</strong>
                {translate(name)}
              </span>
            ))}
          </div>
          <p className="footnote">
            {translate('По лучшим прохождениям в этом режиме. Результатов в выборке —')} {scores.length}.
          </p>
        </section>
      )}
      {p.daily && (
        <section className="panel detailed">
          <div className="section-head">
            <h2>
              <CalendarDays />
              {translate('Ежедневные испытания')}
            </h2>
          </div>
          <StatList
            items={[
              [translate('Игр'), p.daily.days],
              [translate('Серия дней'), p.daily.streak],
              [translate('Рекорд серии'), p.daily.best],
              [translate('В топ-10%'), p.daily.top10],
              [translate('В топ-50%'), p.daily.top50],
            ]}
          />
        </section>
      )}
      {p.pools.map((pool, i) => (
        <section key={i} className="panel detailed">
          <div className="section-head">
            <h2>
              <Gamepad2 />
              {pool.name}
            </h2>
          </div>
          <StatList
            items={[
              [
                translate('Рейтинг'),
                number(pool.rating) + (pool.provisional ? ' ' + translate('· предварительный') : ''),
              ],
              [translate('Место'), ranked(pool.rank)],
              [translate('Игр'), pool.plays],
              [translate('Побед'), pool.wins],
            ]}
          />
        </section>
      ))}
    </div>
  );
}
