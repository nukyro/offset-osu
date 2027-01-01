'use client';
import { translate } from '@/lib/i18n';

import { useMemo, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { calendar, csv, number, shortDate } from '@/lib/client';
import { DAY } from '@/lib/types';
import { dailyActivity, activitySummary, type ActivityDay } from '@/lib/activity';
import { useProfile } from './context';

const labels = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
function delta(value: number | null, unit: string, digits = 0) {
  if (value === null) return '';
  const rounded = Number(value.toFixed(digits)) || 0;
  return ' · ' + (rounded > 0 ? '+' : '') + number(rounded, digits) + ' ' + unit;
}
function describe(d: ActivityDay) {
  return (
    shortDate(d.t) +
    ' ' +
    translate('· игр') +
    ' ' +
    number(d.games) +
    delta(d.pp, 'pp', 2) +
    delta(d.rank, translate('поз.'))
  );
}
function level(n: number, peak: number) {
  return n > 0 ? Math.min(4, Math.ceil(4 * Math.sqrt(n / peak))) : 0;
}

export function ActivityCalendar() {
  const { player, track } = useProfile();
  const days = useMemo(() => dailyActivity(player, track), [player, track]);
  const years = [...new Set([...days.keys()].map((t) => new Date(t).getUTCFullYear()))].reverse();
  const [choice, choose] = useState<number>();
  const [cursor, select] = useState<number>();
  if (!years.length) return null;
  const year = choice && years.includes(choice) ? choice : years[0];
  const values = [...days.values()].filter((d) => new Date(d.t).getUTCFullYear() === year);
  const { active, most, count, high } = activitySummary(values);
  const current = values.find((d) => d.t === cursor) ?? values[values.length - 1];
  const currentIndex = values.indexOf(current);
  const save = () =>
    csv('offset-' + player.id + '-' + player.mode + '-' + year + '.csv', [
      [
        translate('Дата UTC'),
        translate('Прирост числа игр'),
        translate('Изменение PP'),
        translate('Подъём в рейтинге'),
      ],
      ...values.map((d) => [
        new Date(d.t).toISOString().slice(0, 10),
        d.games,
        d.pp === null ? null : +d.pp.toFixed(3),
        d.rank,
      ]),
    ]);
  return (
    <section className="panel detailed activity">
      <div className="section-head wrap">
        <h2>
          <CalendarDays />
          {translate('Календарь игр')}
        </h2>
        <button className="text-btn" onClick={save} aria-label={translate('Сохранить календарь в CSV')}>
          CSV
        </button>
        <label className="field">
          <select
            aria-label={translate('Год календаря')}
            value={year}
            onChange={(e) => {
              choose(+e.target.value);
              select(undefined);
            }}
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="day-stats">
        <span>
          {translate('Игр за известные дни')} <b>{number(count)}</b>
        </span>
        <span>
          {translate('Активных дней')} <b>{active}</b>
        </span>
        <span>
          {translate('Дней подряд')} <b>{most}</b>
        </span>
      </div>
      <div className="activity-grid">
        {labels.map((name, i) => {
          const start = Date.UTC(year, i, 1);
          const n = (Date.UTC(year, i + 1, 1) - start) / DAY;
          const offset = (new Date(start).getUTCDay() + 6) % 7;
          return (
            <div key={i}>
              <span>{translate(name)}</span>
              <div className="day-grid">
                {Array.from({ length: n + offset }, (_, j) => {
                  if (j < offset) return <span key={j} />;
                  const stamp = start + (j - offset) * DAY;
                  const day = days.get(stamp);
                  if (!day) return <i key={j} title={calendar(stamp) + ' ' + translate('· нет данных')} />;
                  return (
                    <button
                      key={j}
                      data-level={level(day.games, high)}
                      title={describe(day)}
                      aria-label={describe(day)}
                      aria-pressed={day.t === current.t}
                      onPointerEnter={() => select(stamp)}
                      onClick={() => select(stamp)}
                      onFocus={() => select(stamp)}
                      tabIndex={day.t === current.t ? 0 : -1}
                      onKeyDown={(e) => {
                        const stride = (
                          {
                            ArrowLeft: -7,
                            ArrowRight: 7,
                            ArrowUp: -1,
                            ArrowDown: 1,
                            Home: -values.length,
                            End: values.length,
                          } as Record<string, number>
                        )[e.key];
                        if (!stride) return;
                        e.preventDefault();
                        const pos = Math.min(values.length - 1, Math.max(0, currentIndex + stride));
                        e.currentTarget.closest('.activity-grid')?.querySelectorAll('button')[pos]?.focus();
                      }}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="day-legend">
        <strong>{describe(current)}</strong>
        <span>
          {translate('Меньше')}
          {[0, 1, 2, 3, 4].map((i) => (
            <i key={i} data-level={i} />
          ))}
          {translate('Больше')}
        </span>
      </div>
      <p className="footnote">
        {translate(
          'Яркость показывает прирост числа игр между соседними дневными замерами UTC. Контур без заливки означает, что данных нет. Нажми на день, чтобы узнать изменение PP и ранга.',
        )}
      </p>
    </section>
  );
}
