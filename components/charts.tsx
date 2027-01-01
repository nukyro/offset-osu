'use client';
import { translate, locale } from '@/lib/i18n';

import { calendar, number, pct, ranked, shortDate } from '@/lib/client';
import { modStats } from '@/lib/skills';
import { compact, extent, PERIODS, series, type Period } from '@/lib/trend';
import { DAY, STATS, type Metric, type Skill } from '@/lib/types';
import {
  Activity,
  ChevronDown,
  Clock3,
  Crosshair,
  Eye,
  Gauge,
  Layers,
  LineChart,
  MousePointer2,
  Music2,
  Radar,
  Shapes,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Wind,
  Zap,
} from 'lucide-react';
import { useId, useMemo, useState, type CSSProperties } from 'react';
import { useApp, useProfile } from './context';
import { Empty, Help, Loader, Notice, Tabs } from './ui';

export function SkillIcon({ skill, size = 17 }: { skill: string; size?: number }) {
  const icons: Record<string, typeof Target> = {
    aim: Crosshair,
    speed: Zap,
    accuracy: Target,
    stamina: Activity,
    reading: Eye,
    tech: Shapes,
    jump: MousePointer2,
    stream: Wind,
    burst: Sparkles,
    rhythm: Music2,
    chord: Layers,
    ln: Clock3,
  };
  const Icon = icons[skill] ?? Gauge;
  return <Icon size={size} />;
}
function point(i: number, r: number): [number, number] {
  const angle = (Math.PI / 3) * i - Math.PI / 2;
  return [124 + Math.cos(angle) * r, 124 + Math.sin(angle) * r];
}
function polygon(radii: number[]) {
  return radii
    .map((r, i) =>
      point(i, r)
        .map((x) => x.toFixed(2))
        .join(','),
    )
    .join(' ');
}
export function RadarPlot({
  skills,
  other,
  active = -1,
  onActive,
  onClick,
}: {
  skills: Skill[];
  other?: Skill[];
  active?: number;
  onActive?: (n: number) => void;
  onClick?: (s: Skill) => void;
}) {
  const id = useId().replaceAll(':', '');
  const r = 91,
    axes = [0, 1, 2, 3, 4, 5];
  const radii = skills.map((s) => (r * (s.value ?? 0)) / 100);
  return (
    <div className="radar-plot">
      <svg
        viewBox="0 0 248 248"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={skills.map((s) => s.name + ' ' + (s.value ?? translate('нет оценки'))).join(', ')}
      >
        <defs>
          <linearGradient id={'fill' + id} x1=".12" y1="0" x2=".75" y2="1">
            <stop stopColor="#fff" stopOpacity=".34" />
            <stop offset=".5" stopColor="#d1d3d9" stopOpacity=".14" />
            <stop offset="1" stopColor="#fafafa" stopOpacity=".25" />
          </linearGradient>
        </defs>
        {[1, 0.8, 0.6, 0.4, 0.2].map((k, i) => (
          <polygon
            key={i}
            points={polygon(axes.map(() => r * k))}
            fill={i % 2 ? '#ffffff03' : 'none'}
            stroke={i === 0 ? '#ffffff3b' : '#ffffff24'}
            strokeWidth="1"
          />
        ))}
        {axes.map((i) => (
          <line
            key={i}
            x1={124}
            y1={124}
            x2={point(i, r)[0]}
            y2={point(i, r)[1]}
            stroke={i === active ? '#fff' : '#ffffff29'}
            strokeDasharray={i === active ? 'none' : '3 3'}
          />
        ))}
        {other && (
          <polygon
            points={polygon(other.map((s) => (r * (s.value ?? 0)) / 100))}
            fill="#ffffff13"
            stroke="#a2a6b3"
            strokeWidth="2"
            strokeDasharray="5 3"
          />
        )}
        <polygon
          points={polygon(radii)}
          fill={'url(#fill' + id + ')'}
          stroke="#f9f9fc"
          strokeWidth="1.85"
          strokeLinejoin="round"
        />
        {skills.map((s, i) => {
          const [x, y] = point(i, radii[i]);
          return (
            s.value != null && (
              <g
                key={i}
                onMouseEnter={() => onActive?.(i)}
                onMouseLeave={() => onActive?.(-1)}
                onClick={() => onClick?.(s)}
                style={{ cursor: onClick ? 'pointer' : 'default' }}
              >
                <circle cx={x} cy={y} r={active === i ? 11 : 6} fill="white" fillOpacity=".13" />
                <circle cx={x} cy={y} r={active === i ? 4.8 : 3.15} fill="white" />
                <circle cx={x} cy={y} r={11} fill="transparent" />
                <title>{s.name + ' · ' + s.value + '/100'}</title>
              </g>
            )
          );
        })}
      </svg>
      {skills.map((s, i) => {
        const [x, y] = point(i, 113);
        const props = {
          style: { top: y / 2.48 + '%', left: x / 2.48 + '%' },
          className: 'radar-mark' + (active === i ? ' selected' : ''),
          title: s.name + ' · ' + (s.value ?? '—'),
        };
        return onClick ? (
          <button
            {...props}
            key={s.key}
            tabIndex={-1}
            aria-label={s.name}
            onClick={() => onClick?.(s)}
            onMouseEnter={() => onActive?.(i)}
            onMouseLeave={() => onActive?.(-1)}
          >
            <SkillIcon skill={s.key} size={18} />
          </button>
        ) : (
          <span key={s.key} {...props}>
            <SkillIcon skill={s.key} />
          </span>
        );
      })}
    </div>
  );
}
export function SkillPanel() {
  const { skills, fetching, error, retryScores, scores } = useProfile();
  const { about, openSkill, go } = useApp();
  const main = skills.slice(0, 6);
  const [active, set] = useState(-1);
  return (
    <section className="panel skill-panel">
      <div className="section-head">
        <h2>
          <Radar />
          {translate('Профиль навыков')}
        </h2>
        <Help onClick={about} />
        <button className="text-btn" onClick={() => go({ section: 'skills' }, true)}>
          {translate('Подробнее')}
        </button>
      </div>
      {fetching && !scores.length ? (
        <Loader rows={4} />
      ) : error && !scores.length ? (
        <Notice text={error} retry={retryScores} />
      ) : !main.some((s) => s.value != null) ? (
        <Empty title={translate('Мало результатов для оценки')}>
          {translate('Нужны хотя бы три прохождения с PP в этом режиме.')}
        </Empty>
      ) : (
        <div className="skills-body">
          <RadarPlot skills={main} active={active} onActive={set} onClick={openSkill} />
          <div className="skill-bars">
            {main.map((s, i) => (
              <button
                key={s.key}
                onClick={() => openSkill(s)}
                onPointerEnter={() => set(i)}
                onPointerLeave={() => set(-1)}
                onFocus={() => set(i)}
                onBlur={() => set(-1)}
                className={'skill-line' + (active === i ? ' selected' : '')}
              >
                <SkillIcon skill={s.key} />
                <span>{s.name}</span>
                <span className="bar">
                  <span style={{ width: (s.value ?? 0) + '%' }} />
                </span>
                <strong>{s.value ?? '—'}</strong>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

const metricName: Record<Metric, string> = {
  pp: 'Динамика PP',
  rank: 'Мировой ранг',
  acc: 'Точность',
  plays: 'Число игр',
  score: 'Рейтинговый счёт',
  sr: 'Ранг по счёту',
};
const fmt = (v: number, metric: Metric) =>
  metric === 'acc'
    ? pct(v)
    : metric === 'rank' || metric === 'sr'
      ? ranked(v)
      : number(v, metric === 'pp' && v < 100 ? 2 : 0);
const axisValue = (n: number, metric: Metric, d: number) => {
  if (metric === 'acc') return number(n, d < 0.08 ? 3 : 2) + '%';
  const sign = metric === 'rank' || metric === 'sr' ? '#' : '';
  if (n >= 1e9 && d >= 4e7) return sign + number(n / 1e9, d < 5e8 ? 2 : 1) + 'B';
  if (n >= 1e6 && d >= 4e4) return sign + number(n / 1e6, d < 5e5 ? 2 : 1) + 'M';
  if (n >= 1000 && d >= 1000 && n % 1000 === 0) return sign + number(n / 1000) + 'k';
  return sign + number(n, d < 4 && metric === 'pp' ? 2 : 0);
};
export function TrendChart({ wide = false }: { wide?: boolean }) {
  const { player, track, tracking, trackError, retryTrack } = useProfile();
  const [choice, setMetric] = useState<Metric | null>(null);
  const metric =
    choice ??
    (!tracking && (!track || track.points.length < 2) && player.rankHistory.some(Boolean) ? 'rank' : 'pp');
  const [period, changePeriod] = useState<Period>('all');
  const [index, hover] = useState<number | null>(null);
  const inverse = metric === 'rank' || metric === 'sr';
  const dots = useMemo(() => series(player, track, metric, period), [player, track, metric, period]);
  const id = useId().replaceAll(':', '');
  const last = dots.at(-1);
  const delta = last ? last.v - dots[0].v : 0;
  const up = inverse ? delta < 0 : delta > 0;
  const current = index === null ? undefined : dots[index];
  const [low, high] = extent(dots, inverse, metric);
  const span = high - low || 1;
  const start = dots[0]?.t ?? 0,
    range = Math.max((last?.t ?? 0) - start, 1);
  const x = (time: number) => ((time - start) / range) * 100;
  const y = (value: number) => (inverse ? ((value - low) / span) * 100 : ((high - value) / span) * 100);
  const shown = useMemo(() => compact(dots, wide ? 500 : 270), [dots, wide]);
  const points = shown.map((d) => [x(d.t), y(d.v)]);
  const plot = points
    .map(([a, b], i) => (i === 0 ? 'M' : 'L') + (a * 6).toFixed(2) + ' ' + (b * 1.8).toFixed(2))
    .join(' ');
  const summary = last ? fmt(last.v, metric) : '—';
  const deltaDigits = metric === 'acc' ? 2 : metric === 'pp' && delta !== 0 && Math.abs(delta) < 1 ? 2 : 0;
  const yLabels = [0, 1, 2, 3, 4].map((i) =>
    axisValue(inverse ? low + (i * span) / 4 : high - (i * span) / 4, metric, span),
  );
  const select = (n: number) => {
    const target = start + range * n;
    let left = 0,
      right = dots.length - 1;
    while (right > left) {
      const mid = Math.floor((left + right) / 2);
      if (dots[mid].t < target) left = mid + 1;
      else right = mid;
    }
    if (left && Math.abs(dots[left - 1].t - target) < Math.abs(dots[left].t - target)) left--;
    hover(left);
  };
  const pointer = current ?? last;
  const rightLegend = range > DAY * 365 * 3;
  const dateLabel = (d: number) => {
    const dt = new Date(d);
    return rightLegend
      ? dt.getUTCFullYear()
      : range > DAY * 150
        ? dt
            .toLocaleDateString(locale(), { month: 'short', year: '2-digit', timeZone: 'UTC' })
            .replace(/\.| г/g, '')
        : shortDate(d, false);
  };
  const labelStep = windowlessTicks(range);
  return (
    <section className={'panel trend-panel' + (wide ? ' wide' : '')}>
      <div className="section-head">
        <label className="chart-select">
          <h2>
            <LineChart />
            <span className="chart-label">{translate(metricName[metric])}</span>
            <span className="chart-label-short">
              {
                {
                  pp: translate('Динамика PP'),
                  rank: translate('Ранг в мире'),
                  score: translate('Рейт. счёт'),
                  acc: translate('Точность'),
                  plays: translate('Число игр'),
                  sr: translate('Ранг (счёт)'),
                }[metric]
              }
            </span>
            <ChevronDown size={15} />
          </h2>
          <select
            value={metric}
            aria-label={translate('Метрика графика')}
            onChange={(e) => {
              hover(null);
              setMetric(e.target.value as Metric);
            }}
          >
            {(Object.keys(STATS) as Metric[]).map((k) => (
              <option value={k} key={k}>
                {translate(metricName[k])}
              </option>
            ))}
          </select>
        </label>
        <Tabs
          value={period}
          onChange={(v) => {
            hover(null);
            changePeriod(v);
          }}
          labels={PERIODS}
          label={translate('Период графика')}
        />
      </div>
      {dots.length < 2 ? (
        tracking ? (
          <Loader rows={4} />
        ) : trackError ? (
          <Notice text={trackError} retry={retryTrack} />
        ) : (
          <Empty title={translate('Недостаточно замеров')}>
            {metric === 'sr' ? (
              translate('В рейтинге по счёту доступны игроки топ-10 000.')
            ) : (
              <>
                <span>{translate('Выбери другой период или открой')} </span>
                <button
                  className="text-btn"
                  onClick={() => {
                    setMetric('rank');
                    changePeriod('three');
                  }}
                >
                  {translate('ранг за 90 дней')}
                </button>
              </>
            )}
          </Empty>
        )
      ) : (
        <>
          <div className="trend-top">
            <strong className={summary.length > 12 ? 'long-stat' : ''}>
              {summary}
              {metric === 'pp' && <small> pp</small>}
            </strong>
            <span
              className={'delta ' + (delta === 0 ? 'flat' : up ? 'up' : 'down')}
              title={translate('Изменение с') + ' ' + calendar(start)}
            >
              {delta !== 0 && (up ? <TrendingUp size={15} /> : <TrendingDown size={15} />)}
              {delta > 0 ? '+' : ''}
              {number(delta, deltaDigits)}
              {metric === 'acc' ? ' ' + translate('п.п.') : metric === 'pp' ? ' pp' : ''}
            </span>
          </div>
          <div
            className="plot"
            style={
              {
                '--axis': Math.min(116, Math.max(34, Math.max(...yLabels.map((s) => s.length)) * 7 + 8)) + 'px',
              } as CSSProperties
            }
          >
            {yLabels.map((s, i) => (
              <div key={i} className="grid-line" style={{ top: i * 25 + '%' }}>
                <span>{s}</span>
              </div>
            ))}
            <div
              className="graph"
              tabIndex={0}
              role="slider"
              aria-label={translate('Значение по датам,') + ' ' + translate(metricName[metric])}
              aria-valuemin={0}
              aria-valuemax={dots.length - 1}
              aria-valuenow={index ?? dots.length - 1}
              aria-valuetext={pointer && calendar(pointer.t) + ' · ' + fmt(pointer.v, metric)}
              onPointerMove={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                select((e.clientX - box.left) / box.width);
              }}
              onPointerDown={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                select((e.clientX - box.left) / box.width);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== 'touch') hover(null);
              }}
              onBlur={() => hover(null)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault();
                  hover(
                    Math.max(
                      0,
                      Math.min(dots.length - 1, (index ?? dots.length - 1) + (e.key === 'ArrowLeft' ? -1 : 1)),
                    ),
                  );
                }
                if (e.key === 'Escape') hover(null);
              }}
            >
              <svg viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient id={'shade' + id} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#fff" stopOpacity=".22" />
                    <stop offset="1" stopColor="#fff" stopOpacity=".008" />
                  </linearGradient>
                </defs>
                <path d={plot + ' L600 180 L0 180 Z'} fill={'url(#shade' + id + ')'} />
                <path
                  d={plot}
                  stroke="#f5f6fa"
                  strokeWidth="2.15"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  fill="none"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {current && <i className="crossline" style={{ left: x(current.t) + '%' }} />}
              {pointer && (
                <span className="point" style={{ left: x(pointer.t) + '%', top: y(pointer.v) + '%' }} />
              )}
              {current && (
                <div
                  className="plot-tip"
                  style={{
                    left: 'clamp(65px,' + x(current.t) + '%,calc(100% - 65px))',
                    top: y(current.v) > 55 ? '2%' : '53%',
                  }}
                >
                  <span>{shortDate(current.t)}</span>
                  <strong>
                    {fmt(current.v, metric)}
                    {metric === 'pp' ? ' pp' : ''}
                  </strong>
                </div>
              )}
            </div>
            <div className="x-labels">
              {Array.from({ length: labelStep }, (_, i) => (
                <span key={i}>{dateLabel(start + (range * i) / (labelStep - 1))}</span>
              ))}
            </div>
          </div>
        </>
      )}
      {wide && (
        <div className="chart-note">
          {translate('Замеров за период —')} {number(dots.length)}
          {dots.length > 0 ? ' · ' + shortDate(start) + ' — ' + shortDate(last!.t) : ''}
          {translate('. Линия соединяет доступные замеры. Источники —')}{' '}
          {metric === 'sr' ? 'Score Rank' : translate('osu!, osu!track и offset!')}.
        </div>
      )}
    </section>
  );
}
function windowlessTicks(span: number) {
  return span < 4 * DAY ? Math.max(2, Math.floor(span / DAY) + 1) : 5;
}

export function ModPanel() {
  const { scores, fetching } = useProfile();
  const { go } = useApp();
  const stats = modStats(scores);
  const top = stats.slice(0, 4);
  if (stats.length > 4)
    top.push({
      name: translate('Другие'),
      pp: 0,
      count: stats.slice(4).reduce((a, b) => a + b.count, 0),
      acc: 0,
    });
  const fills = ['#f4f4f5', '#a5a6ae', '#72737e', '#50525d', '#383941'];
  return (
    <section className="panel mod-panel">
      <div className="section-head">
        <h2>
          <Layers />
          {translate('Любимые моды')}
        </h2>
        <button className="text-btn" onClick={() => go({ section: 'skills' }, true)}>
          {translate('Анализ')}
        </button>
      </div>
      {fetching && !scores.length ? (
        <Loader />
      ) : !scores.length ? (
        <Empty title={translate('Нет данных по модам')} />
      ) : (
        <div className="mod-content">
          <div className="donut">
            <svg viewBox="0 0 150 150" aria-hidden="true">
              {top.map((m, i) => {
                const value = (100 * m.count) / scores.length;
                const from = (100 * top.slice(0, i).reduce((n, item) => n + item.count, 0)) / scores.length;
                return (
                  <circle
                    key={m.name}
                    cx="75"
                    cy="75"
                    r="65"
                    fill="none"
                    stroke={fills[i]}
                    strokeWidth="14"
                    pathLength="100"
                    strokeDasharray={Math.max(0.5, value - (top.length > 1 ? 0.85 : 0)) + ' 100'}
                    strokeDashoffset={-from}
                    transform="rotate(-90 75 75)"
                  />
                );
              })}
            </svg>
            <span>
              <strong>{scores.length}</strong>
              {translate('результатов')}
            </span>
          </div>
          <div className="mod-legend">
            {top.map((m, i) => (
              <div key={m.name}>
                <i style={{ background: fills[i] }} />
                {m.name}
                <strong>{number((m.count / scores.length) * 100, 0)}%</strong>
              </div>
            ))}
          </div>
        </div>
      )}
      {scores.length > 0 && (
        <div className="mod-note">
          <span>
            {translate('Средняя точность с')} {stats[0].name}
          </span>
          <strong>{pct(stats[0].acc)}</strong>
        </div>
      )}
    </section>
  );
}
