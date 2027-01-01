'use client';
import { translate } from '@/lib/i18n';

import { copy, duration, mapURL, number, path, pct, stamp, useDelay, useRequest } from '@/lib/client';
import { labels as hitLabels } from '@/lib/hit-counts';
import { calcMods } from '@/lib/normalize';
import { ppEffect } from '@/lib/performance';
import { timeRate } from '@/lib/practice';
import {
  MODES,
  type Breakdown,
  type Forecast,
  type Forms,
  type MapItem,
  type Play,
  type Skill,
  type TrainingMap,
} from '@/lib/types';
import { Activity, Calculator, Check, Copy, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { SkillIcon } from './charts';
import { useApp, useProfile } from './context';
import { Mods, Notice, SaveMap, ScoreGrade, ScoreRow, StatList, Wait } from './ui';

export function Info() {
  return (
    <div className="prose">
      <h3>{translate('Что измеряет шкала')}</h3>
      <p>
        {translate(
          'offset! оценивает навыки по сотне лучших прохождений с PP в выбранном режиме. Шкала от 0 до 100 показывает, какие нагрузки встречаются в сильных играх. Это оценка offset!, она не является официальным рейтингом или процентилем.',
        )}
      </p>
      <h3>{translate('Как считается балл')}</h3>
      <ol>
        <li>
          {translate(
            'Для каждой карты считаем нагрузку на конкретный навык с учётом сложности, темпа, длительности, плотности и модов.',
          )}
        </li>
        <li>
          {translate(
            'Нагрузка даёт 57% балла, точность с поправкой на промахи — 28%, уровень PP результата — 15%. Вклад PP растёт как квадратный корень и достигает максимума при 1 600 pp.',
          )}
        </li>
        <li>
          {translate(
            'Усредняем до 12 лучших оценок. Если нашлось меньше трёх подходящих прохождений, ставим прочерк.',
          )}
        </li>
      </ol>
      <p>
        {translate(
          'По файлам .osu считаем интервалы, дистанцию между началами объектов, серии и плотность. Для остальных карт используем доступные параметры сложности. Разбор паттернов не реконструирует движения руки или конкретные ошибки по реплею.',
        )}
      </p>
      <p>
        {translate(
          'Топ может смещать оценку в сторону любимых карт. Открой отдельный навык, чтобы проверить, на каких прохождениях он основан.',
        )}
      </p>
      <p>
        {translate(
          'Калькулятор сравнивает взвешенную сумму PP до и после новой игры. На одной сложности оставляем лучший результат. Вес первой игры — 100%, каждая следующая получает 95% от предыдущего веса.',
        )}{' '}
        <a href="https://osu.ppy.sh/wiki/ru/Performance_points" target="_blank" rel="noreferrer">
          {translate('Правила osu!')}
        </a>
      </p>
      <h3>{translate('Источники и архив')}</h3>
      <p>
        <a href="https://osu.ppy.sh/" target="_blank" rel="noreferrer">
          osu!
        </a>{' '}
        {translate('и')}{' '}
        <a href="https://mirror.hinamizawa.ai/_next/docs/player" target="_blank" rel="noreferrer">
          hinai
        </a>{' '}
        {translate(
          'дают публичные данные профиля, карты и результаты. Звёзды с модами и моделирование PP доступны для поддерживаемых комбинаций через',
        )}{' '}
        <a href="https://mirror.hinamizawa.ai/_next/docs/pp" target="_blank" rel="noreferrer">
          {translate('rosu-pp на hinai')}
        </a>
        .
      </p>
      <p>
        <a href="https://ameobea.me/osutrack/" target="_blank" rel="noreferrer">
          osu!track
        </a>{' '}
        {translate('дополняет историю PP, точности и ранга.')}{' '}
        <a href="https://score.respektive.pw/" target="_blank" rel="noreferrer">
          Score Rank
        </a>{' '}
        {translate('показывает отдельный рейтинг по сумме рейтинговых очков.')}
      </p>
      <p>
        {translate(
          'В истории топов показаны старые записи osu!track. Для совпадающих карты, модов и счёта сохраняем одну запись. Доля архива у разных игроков отличается.',
        )}
      </p>
      <p>
        {translate(
          'offset! сохраняет дневной снимок открытого профиля и загруженные результаты. Даты замеров приведены в UTC. Старая история зависит от охвата источников, а приватные данные недоступны.',
        )}
      </p>
    </div>
  );
}
export function Preferences({ clear }: { clear: () => void }) {
  const { contrast, setContrast, about, close, toast } = useApp();
  return (
    <div className="prose">
      <button className="setting" role="switch" aria-checked={contrast} onClick={() => setContrast(!contrast)}>
        <span>
          <strong>{translate('Высокий контраст')}</strong>
          <small>{translate('Более яркие подписи и границы панелей')}</small>
        </span>
        <i />
      </button>
      <p>
        {translate(
          'Избранное и последние поиски сохраняются в этом браузере. Историю просмотров можно очистить отдельно.',
        )}
      </p>
      <div className="actions">
        <button
          className="btn"
          onClick={() => {
            clear();
            close();
            toast(translate('История поиска очищена'));
          }}
        >
          {translate('Очистить историю')}
        </button>
        <button className="btn primary" onClick={about}>
          {translate('О расчётах и данных')}
        </button>
      </div>
    </div>
  );
}
export function ShareLink({ url }: { url: string }) {
  const [done, set] = useState(false);
  return (
    <div className="prose">
      <p>
        {translate(
          'Эта ссылка откроет выбранный профиль и раздел. Доступ к сайту зависит от настроек публикации offset!.',
        )}
      </p>
      <label className="field">
        <input
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
          aria-label={translate('Ссылка на профиль')}
        />
      </label>
      <div className="actions">
        <button className="btn primary" onClick={async () => set(await copy(url))}>
          {done ? <Check /> : <Copy />}
          {done ? translate('Скопировано') : translate('Копировать ссылку')}
        </button>
      </div>
    </div>
  );
}
export function SkillDetail({ skill: s }: { skill: Skill }) {
  const { forms } = useProfile();
  const { go, close } = useApp();
  const n = s.examples.filter((p) => forms[p.mapId]).length;
  return (
    <div className="skill-detail">
      <div className="skill-description">
        <div className="skill-focus">
          <SkillIcon skill={s.key} size={22} />
          <strong>{s.value ?? '—'}</strong>
          <span>/ 100</span>
        </div>
        <p>{s.hint}</p>
      </div>
      <div className="practice-note">
        <h3>{translate('Как тренировать')}</h3>
        <p>{s.guide}</p>
        <button
          className="btn subtle"
          onClick={() => {
            close();
            go({ section: 'maps', focus: s.key }, true);
          }}
        >
          {translate('Подобрать карты')}
        </button>
      </div>
      <h3>{translate('Карты в расчёте')}</h3>
      <p className="muted">
        {s.examples.length} {translate('из')} {s.n} {translate('подходящих игр. С разметкой —')} {n}.{' '}
        {s.n < 3 ? translate('Для оценки нужно минимум три результата.') : ''}
      </p>
      <div className="plays">
        {s.examples.map((p, i) => (
          <ScoreRow key={p.scoreId} play={p} index={i + 1} compact />
        ))}
      </div>
    </div>
  );
}
function CalculatorForm({ item: m }: { item: Play | TrainingMap }) {
  const [mod, choose] = useState(calcMods(m.mods));
  const [acc, setAcc] = useState('acc' in m ? m.acc.toFixed(2) : '98.00');
  const [miss, setMiss] = useState('miss' in m ? String(m.miss) : '0');
  const [combo, setCombo] = useState('combo' in m ? String(m.combo) : '');
  const ok = !!acc && +acc >= 0 && +acc <= 100 && /^\d{1,5}$/.test(miss) && /^\d{0,5}$/.test(combo);
  const args = ok
    ? path('forecast', { id: m.mapId, mode: m.mode, mods: mod, acc: +acc, miss: +miss, combo: +combo })
    : null;
  const delayed = useDelay(args, 450);
  const r = useRequest<Forecast>(delayed);
  const d = r.value;
  const profile = useProfile();
  const effect = profile?.player.mode === m.mode && d ? ppEffect(profile.scores, m.mapId, d.pp) : null;
  return (
    <section className="calc">
      <h3>
        <Calculator size={18} />
        {translate('Калькулятор PP')}
      </h3>
      <div className="form-grid">
        <label>
          {translate('Моды')}
          <select value={mod} onChange={(e) => choose(e.target.value)}>
            {[
              ...new Set([
                calcMods(m.mods),
                'NM',
                'HD',
                'HR',
                'DT',
                'HDDT',
                'HDHR',
                'HDHRDT',
                'HRDT',
                'EZ',
                'HT',
                'FL',
              ]),
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          {translate('Точность, %')}
          <input
            type="number"
            step=".01"
            min={0}
            max={100}
            value={acc}
            onChange={(e) => setAcc(e.target.value)}
          />
        </label>
        <label>
          {translate('Промахи')}
          <input type="number" min={0} value={miss} onChange={(e) => setMiss(e.target.value)} />
        </label>
        <label>
          {translate('Комбо')}
          <input
            type="number"
            min={0}
            value={combo}
            placeholder={translate('Макс.')}
            onChange={(e) => setCombo(e.target.value)}
          />
        </label>
      </div>
      {!ok ? (
        <span className="muted">
          {translate('Проверь точность от 0 до 100 и целые значения промахов и комбо.')}
        </span>
      ) : r.loading || delayed !== args ? (
        <Wait label={translate('Считаем PP')} />
      ) : r.error ? (
        <Notice text={r.error} retry={r.retry} />
      ) : (
        d && (
          <>
            <div className="quick-values">
              <span>
                <strong>{number(d.pp, 1)} pp</strong>
                {translate('Прогноз')}
              </span>
              <span>
                <strong>{d.full == null ? '—' : number(d.full, 1) + ' pp'}</strong>
                {translate('При полном комбо')}
              </span>
              <span>
                <strong>{number(d.stars, 2)}★</strong>
                {translate('Сложность')}
              </span>
            </div>
            {effect && (!d.maxCombo || +combo <= d.maxCombo) && (
              <div className="calc-impact">
                <strong>
                  {effect.gain > 0 ? '+' + number(effect.gain, 2) + ' pp' : translate('Без прироста PP')}
                </strong>
                <span>
                  {effect.place
                    ? translate('Место в топе') + ' ' + profile.player.name + ' — #' + effect.place
                    : effect.before >= d.pp
                      ? translate('Текущий результат на этой карте не хуже.')
                      : translate('Результат за пределами топ-100.')}
                </span>
                <small>
                  {translate('Оценка вклада с учётом сдвига остальных игр в топе.')}{' '}
                  {effect.before > 0
                    ? translate('Сейчас на карте') + ' ' + number(effect.before, 2) + ' pp. '
                    : ''}
                  {translate('Бонус и результаты ниже топ-100 не учитываются.')}
                </small>
              </div>
            )}
            {+combo > d.maxCombo && d.maxCombo > 0 && (
              <p className="muted">
                {translate('Максимальное комбо этой сложности —')} {number(d.maxCombo)}×.
              </p>
            )}
          </>
        )
      )}
      <small>
        {translate(
          'Оценка rosu-pp при заданной точности. Версия клиента, настройки модов и попадания по слайдерам могут повлиять на фактические PP.',
        )}
      </small>
    </section>
  );
}
function ShapeDetail({ m, forms }: { m: MapItem; forms: Forms }) {
  const existing = forms[m.mapId];
  const remote = useRequest<Forms>(existing ? null : path('charts', { ids: m.mapId }));
  const f = existing ?? remote.value?.[m.mapId];
  const rate = 'rate' in m ? Number(m.rate) : 'mods' in m ? timeRate(m.mods as string[]) : 1;
  if (remote.loading) return <Wait label={translate('Анализируем разметку карты')} />;
  if (!f) return <Notice text={translate('Нет доступной разметки этой сложности.')} retry={remote.retry} />;
  return (
    <section className="map-chart">
      <h3>
        <Activity size={19} />
        {translate('Нагрузка по ходу карты')}
      </h3>
      <div className="histogram">
        {f.strain.map((v, i) => (
          <i
            key={i}
            style={{ height: Math.max(2, v) + '%' }}
            title={duration(Math.floor((f.length * i) / 64 / rate)) + ' · ' + v + translate('% от пика')}
          />
        ))}
      </div>
      <div className="between muted">
        <span>0:00</span>
        <span>{duration(Math.round(f.length / rate))}</span>
      </div>
      <div className="quick-values">
        <span>
          <strong>{number(f.nps * rate, 1)}</strong>
          {translate('Объектов/с')}
        </span>
        <span>
          <strong>{number(f.peak * rate, 1)}</strong>
          {translate('Пик на 10 с¹')}
        </span>
        <span>
          <strong>{number(f.long)}</strong>
          {translate('Нот в серии')}
        </span>
      </div>
      <small>
        {translate(
          '¹ Частота стартов объектов в самом плотном 10-секундном окне карты до изменения скорости. Столбцы показывают относительную нагрузку на 64 отрезках.',
        )}
      </small>
    </section>
  );
}
export function MapDetail({ item: m }: { item: MapItem }) {
  const data = useProfile();
  const p = 'scoreId' in m ? (m as Play) : undefined;
  const t = 'bpm' in m ? (m as TrainingMap | Play) : undefined;
  const [calc, show] = useState(false);
  const breakdown = useRequest<Breakdown>(
    p && p.passed && !p.custom
      ? path('breakdown', {
          id: p.mapId,
          mode: p.mode,
          mods: calcMods(p.mods),
          acc: p.acc.toFixed(2),
          miss: p.miss,
          combo: p.combo,
          lazer: p.classic ? 0 : 1,
        })
      : null,
  );
  const attributes = breakdown.value;
  const difficulty = attributes?.stars ?? p?.modStars ?? m.stars;
  const modded = !!(p?.mods.length && (attributes?.stars || p?.modStars));
  const statLabel: Record<string, string> = {
    aim: translate('Аим'),
    speed: translate('Скорость'),
    accuracy: translate('Точность'),
    flashlight: translate('Фонарик'),
    difficulty: translate('Сложность'),
    reading: translate('Чтение'),
  };
  const scoreLink = p ? 'https://osu.ppy.sh/scores/' + (p.legacy ? p.mode + '/' : '') + p.scoreId : '';
  const statNames = hitLabels[m.mode].map((s) => translate(s));
  const playStats: [string, string][] = [];
  if (p?.sliderTails)
    playStats.push([translate('Концы слайдеров'), p.sliderTails.map((v) => number(v)).join(' / ')]);
  if (p?.sliderTicks)
    playStats.push([translate('Тики слайдеров'), p.sliderTicks.map((v) => number(v)).join(' / ')]);
  if (p?.comboBreaks != null) playStats.push([translate('Срывы комбо'), number(p.comboBreaks)]);
  if (p?.drumBonus != null) playStats.push([translate('Бонусные удары'), number(p.drumBonus)]);
  return (
    <div className="play-detail">
      <div className="map-heading">
        <small>{m.artist}</small>
        <h2>{m.title}</h2>
        <p>
          {m.version}
          {m.creator && ' · ' + m.creator}
        </p>
      </div>
      <div className="between map-meta">
        <strong>{number(difficulty, 2)}★</strong>
        <span title={modded ? translate('Базовая сложность') + ' ' + number(m.stars, 2) + '★' : undefined}>
          {modded ? translate('с модами') : p?.mods.length ? translate('базовая') : MODES[m.mode]}
        </span>
        {t && (
          <>
            <Mods mods={t.mods} />
            <span>{number(t.bpm, t.bpm % 1 ? 1 : 0)} BPM</span>
          </>
        )}
        <span>{m.duration ? duration(m.duration) : '—'}</span>
        <SaveMap item={m} />
      </div>
      {p && (
        <>
          <div className="score-summary">
            <ScoreGrade grade={p.grade} />
            <strong>{p.pp === null ? '—' : number(p.pp, 2) + ' pp'}</strong>
            <span>{pct(p.acc)}</span>
            <span>
              {number(p.combo)}
              {attributes?.maxCombo ? ' / ' + number(attributes.maxCombo) : ''}×
            </span>
            <span>{p.fc ? 'FC' : translate('Промахи') + ' · ' + p.miss}</span>
          </div>
          <div className="hit-counts">
            {p.hits.map((h, i) =>
              statNames[i] ? (
                <span key={i}>
                  <strong>{number(h)}</strong>
                  {statNames[i]}
                </span>
              ) : null,
            )}
          </div>
          <StatList
            items={[
              [translate('Дата игры'), stamp(p.date)],
              [translate('Счёт'), number(p.score)],
              ...playStats,
              [translate('Вклад с весом'), p.weight == null ? '—' : number(p.weight, 2) + ' pp'],
              [
                translate('Доля прохождений у всех игроков'),
                p.mapPlays ? pct((100 * p.passes) / p.mapPlays) : '—',
              ],
            ]}
          />
        </>
      )}
      {t && (
        <div className="attributes">
          {m.mode !== 'mania' && m.mode !== 'taiko' && (
            <span>
              AR <b>{number(t.ar, 2)}</b>
            </span>
          )}
          <span>
            OD <b>{number(t.od, 2)}</b>
          </span>
          <span>
            {m.mode === 'mania' ? translate('Клавиш') : 'CS'} <b>{number(t.cs, 1)}</b>
          </span>
          {t.hp > 0 && (
            <span>
              HP <b>{number(t.hp, 1)}</b>
            </span>
          )}
          {!p && (
            <span>
              SS <b>{number(t.pp ?? 0)} pp</b>
            </span>
          )}
        </div>
      )}
      {'plays' in m && (
        <p className="muted">
          {translate('Игр на этой сложности —')} {number(Number(m.plays))}
        </p>
      )}
      <div className="actions">
        <a className="btn primary" href={mapURL(m)} target="_blank" rel="noreferrer">
          <ExternalLink />
          {translate('Карта osu!')}
        </a>
        {p && (
          <a className="btn" href={scoreLink} target="_blank" rel="noreferrer">
            <ExternalLink />
            {translate('Результат')}
          </a>
        )}
        {t && (
          <button className="btn" onClick={() => show(!calc)} aria-expanded={calc}>
            <Calculator />
            {calc ? translate('Скрыть расчёт') : translate('Рассчитать PP')}
          </button>
        )}
      </div>
      {calc && t && <CalculatorForm item={t} />}
      {p && attributes && attributes.parts.length > 1 && (
        <section className="parts">
          <h3>{translate('Из чего складываются PP')}</h3>
          {attributes.parts.map(({ key, value }) => (
            <div className="part-stat" key={key}>
              <span>{statLabel[key] ?? key}</span>
              <span className="bar">
                <span
                  style={{ width: (100 * value) / Math.max(...attributes.parts.map((a) => a.value)) + '%' }}
                />
              </span>
              <strong>{number(value, 1)} pp</strong>
            </div>
          ))}
          <small>
            {translate('Модель')} {attributes.engine} {translate('оценивает игру в')}{' '}
            {number(attributes.estimated, 1)}{' '}
            {translate('pp. Компоненты объединяются нелинейно. В профиле сохранено официальное значение.')}
          </small>
        </section>
      )}
      <ShapeDetail m={m} forms={data?.forms ?? {}} />
    </div>
  );
}
