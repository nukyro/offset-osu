import type { Mode, Play } from './types';

export const labels: Record<Mode, string[]> = {
  osu: ['', '300', '', '100', '50', 'Промахи'],
  taiko: ['', 'Отлично', '', 'Хорошо', '', 'Промахи'],
  fruits: ['', 'Фрукты', 'Мелкие мимо', 'Капли', 'Мелкие капли', 'Промахи'],
  mania: ['MAX', '300', '200', '100', '50', 'Промахи'],
};

export function sumHits(plays: Play[], mode: Mode) {
  return labels[mode]
    .map((name, i) => ({
      name,
      count: plays.reduce((t, p) => (p.mode === mode ? t + (p.hits[i] || 0) : t), 0),
    }))
    .filter((e) => e.name);
}

export function profileLabels(mode: Mode) {
  if (mode === 'fruits') return ['Фрукты', 'Капли', 'Мелкие капли', 'Промахи'];
  if (mode === 'taiko') return ['Отлично', 'Хорошо', '', 'Промахи'];
  return ['300', '100', '50', 'Промахи'];
}
