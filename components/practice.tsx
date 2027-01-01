'use client';
import { translate } from '@/lib/i18n';

import { number, path, useDelay, useRequest } from '@/lib/client';
import { practiceFit } from '@/lib/practice';
import type { Forms, Skill, TrainingMap } from '@/lib/types';
import { ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { SkillIcon } from './charts';
import { useApp, useProfile } from './context';
import { Cover, Empty, Notice, Wait } from './ui';

export function Picks({ items, skill }: { items: TrainingMap[]; skill: Skill }) {
  const { openMap } = useApp();
  const { scores } = useProfile();
  const pool = useMemo(() => {
    const seen = new Set(scores.map((s) => s.mapId));
    return items
      .filter((m) => !seen.has(m.mapId))
      .map((m) => practiceFit(m, skill.key))
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((r) => r.map);
  }, [scores, items, skill.key]);
  const key = pool.map((m) => m.mapId).join(',');
  const after = useDelay(key, 350);
  const ready = key === after;
  const shapes = useRequest<Forms>(ready && key ? path('charts', { ids: key }) : null);
  const picks = pool
    .flatMap((m) => (shapes.value?.[m.mapId] ? [practiceFit(m, skill.key, shapes.value[m.mapId])] : []))
    .filter((v) => v.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  return (
    <div className="practice-picks">
      <h3>
        <SkillIcon skill={skill.key} />
        {skill.name}
      </h3>
      {shapes.loading || !ready ? (
        <Wait label={translate('Ищем подходящие паттерны в разметке')} />
      ) : shapes.error ? (
        <Notice text={shapes.error} retry={shapes.retry} />
      ) : !picks.length ? (
        <Empty title={translate('Здесь нет подходящих карт для этой тренировки')}>
          {translate('Выбери другую страницу или сложность.')}
        </Empty>
      ) : (
        <div className="picks">
          {picks.map(({ map, label }) => (
            <button key={map.mapId} onClick={() => openMap(map)}>
              <Cover item={map} />
              <span className="song">
                <strong>{map.title}</strong>
                <span>
                  {number(map.stars, 2)}★ · {map.version}
                </span>
                <b>{label}</b>
              </span>
              <ChevronRight size={15} />
            </button>
          ))}
        </div>
      )}
      <p>
        {translate(
          'Для тренировки выбираем до шести карт за пределами твоего топа на этой странице. Разбираем разметку и показываем три наиболее подходящие.',
        )}
      </p>
    </div>
  );
}
