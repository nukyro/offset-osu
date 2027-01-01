import type { Mode, Forms, Play, Skill } from './types';

const clip = (value: number) => Math.min(1, Math.max(0, value));
const band = (value: number, start: number, end: number) => clip((value - start) / (end - start));
export const mean = (values: number[]) => values.reduce((total, n) => total + n, 0) / Math.max(1, values.length);
type Definition = [key: string, name: string, hint: string, guide: string];
const skills: Definition[] = [
  [
    'aim',
    'Аим',
    'Скорость перемещения, размах прыжков, размер кругов и сложность.',
    'Начни с коротких карт с широкими прыжками. Следи за точностью приземления курсора и лишь потом поднимай скорость.',
  ],
  [
    'speed',
    'Скорость',
    'Пиковая частота нажатий, плотность нот и темп с модами.',
    'Чередуй короткие серии по 3–5 нот на комфортном темпе. Если точность держится, добавь 5 BPM.',
  ],
  [
    'accuracy',
    'Точность',
    'Доля точных попаданий с учётом OD и промахов.',
    'Сыграй знакомую карту без ускорения и сравни число 100 и 50. Цель на следующую попытку — сократить их вдвое.',
  ],
  [
    'stamina',
    'Выносливость',
    'Длина карты, плотность и способность держать темп на длинных сериях.',
    'Выбери карту длиннее трёх минут чуть ниже обычной сложности. Сравни точность в начале и в конце игры.',
  ],
  [
    'reading',
    'Чтение',
    'Время на реакцию, плотность объектов и моды, влияющие на видимость.',
    'Чередуй привычный AR с более низким и высоким. На знакомой сложности попробуй Hidden и сравни стабильность.',
  ],
  [
    'tech',
    'Техника',
    'Смена ритма, резкие повороты и доля слайдеров.',
    'Потренируй переходы между разными ритмами на картах с частыми сменами направления и слайдерами.',
  ],
];
const special: Record<Exclude<Mode, 'osu'>, Record<string, Definition>> = {
  mania: {
    aim: [
      'chord',
      'Аккорды',
      'Доля одновременных нажатий и плотность партий.',
      'Чередуй одиночные ноты с двойными и тройными аккордами на медленной скорости.',
    ],
    reading: [
      'reading',
      'Чтение',
      'Число клавиш, плотность и моды на видимость.',
      'Закрепи удобную скорость прокрутки и попробуй разные паттерны на одинаковом количестве клавиш.',
    ],
    tech: [
      'ln',
      'Длинные ноты',
      'Доля удержаний в карте и смена ритма.',
      'Сыграй карту с удержаниями и проверь точность как нажатий, так и отпусканий.',
    ],
  },
  taiko: {
    aim: [
      'rhythm',
      'Ритм',
      'Смена интервалов и плотность сложных связок.',
      'Отработай смены деления бита отдельно на медленном темпе.',
    ],
    reading: [
      'reading',
      'Чтение',
      'Плотность ударов и влияние модов на видимость.',
      'Потренируйся распознавать сочетания красных и синих на длинных сериях.',
    ],
    tech: [
      'tech',
      'Контроль',
      'Смены ритма и неоднородность быстрых серий.',
      'Отработай чередование рук на медленных связках, затем добавь короткие серии.',
    ],
  },
  fruits: {
    aim: [
      'aim',
      'Перемещение',
      'Частота, расстояния между объектами и сложность.',
      'Сыграй карту с частыми сменами направления и отработай выход из рывка.',
    ],
    tech: [
      'tech',
      'Контроль',
      'Изменение интервалов и плотности последовательностей.',
      'Закрепи короткие движения на плотных рядах, постепенно добавляя рывки.',
    ],
  },
};
const extra: Definition[] = [
  [
    'jump',
    'Джампы',
    'Прыжки между объектами с дистанцией свыше 135 пикселей за 260 мс на базовой скорости.',
    'Останови курсор на каждой ноте, прежде чем переводить его к следующей.',
  ],
  [
    'stream',
    'Стримы',
    'Серии от восьми нот с интервалами до 125 мс на базовой скорости.',
    'Постепенно удлиняй серии, сохраняя ровное чередование пальцев.',
  ],
  [
    'burst',
    'Бёрсты',
    'Короткие связки по 3–7 нот и пиковая скорость.',
    'Контролируй последний удар и выход из каждой короткой серии.',
  ],
  [
    'rhythm',
    'Ритм',
    'Частота заметных изменений между соседними интервалами.',
    'Поищи карты с триолями и переходами между разными ритмическими рисунками.',
  ],
];

export function evaluate(scores: Play[], mode: Mode, forms: Forms = {}): Skill[] {
  const selected = scores.filter((s) => s.passed && s.pp != null && s.pp > 0 && s.mode === mode).slice(0, 100);
  const defs = skills.map((d) => (mode === 'osu' ? d : (special[mode][d[0]] ?? d)));
  if (mode === 'osu') defs.push(...extra);
  const perMap = selected.map((s) => {
    const f = forms[s.mapId];
    const count = s.circles + s.sliders + s.spinners || s.hits.reduce((a, b) => a + b, 0);
    const nps = f ? f.nps * s.rate : count / Math.max(1, s.duration);
    const sr = band(s.modStars ?? s.stars, 1.25, 11.5);
    const density = band(nps, 1.2, mode === 'mania' ? 24 : 10);
    const peak = f ? band(f.peak * s.rate, 2, mode === 'mania' ? 36 : 14) : density;
    const speed = f ? band(f.fastest * s.rate, 3, 19) : 0.6 * density + 0.4 * band(s.bpm, 105, 330);
    const precision = clip((s.acc - 83) / 17);
    const execution = 0.74 * precision + 0.26 * Math.exp((-s.miss * 150) / Math.max(count, 50));
    const visibility = s.mods.includes('FL') ? 1 : s.mods.includes('HD') || s.mods.includes('FI') ? 0.8 : 0.05;
    const readingPressure =
      mode === 'mania'
        ? band(s.cs, 2, 9)
        : mode === 'taiko'
          ? density
          : clip(Math.max((s.ar - 6) / 5, (6 - s.ar) / 6));
    const ratio = f?.sliders ?? s.sliders / Math.max(1, count);
    const rhythm = f ? clip(f.rhythm / 0.6) : 0.4 * sr + 0.6 * density;
    const jumping = f ? clip(f.jump / 0.5) : 0.5 * sr + 0.5 * density;
    const velocity = f ? band(f.aim * s.rate, 0.22, 3) : sr;
    const workload: Record<string, number | undefined> = {
      aim: 0.32 * sr + 0.3 * velocity + 0.2 * jumping + 0.18 * band(s.cs, 2.5, 6),
      speed: 0.42 * speed + 0.28 * peak + 0.2 * density + 0.1 * band(s.bpm, 120, 350),
      accuracy: 0.56 * clip((s.acc - 90) / 10) + 0.29 * band(s.od, 4, 10.8) + 0.15 * sr,
      stamina:
        0.46 * band(s.duration, 40, 330) + 0.24 * density + 0.18 * peak + 0.12 * (f ? clip(f.long / 42) : sr),
      reading: 0.25 * density + 0.36 * readingPressure + 0.22 * visibility + 0.17 * sr,
      tech: 0.26 * sr + 0.28 * rhythm + 0.22 * (f ? clip(f.tech / 0.28) : density) + 0.24 * clip(ratio / 0.55),
      chord:
        f && f.mode === 3 ? 0.54 * clip(f.tech / 0.42) + 0.24 * density + 0.22 * sr : 0.55 * sr + 0.45 * density,
      ln:
        f && f.mode === 3
          ? 0.55 * clip(f.hold / 0.5) + 0.25 * rhythm + 0.2 * sr
          : 0.6 * clip(ratio / 0.5) + 0.4 * sr,
      jump: f && f.jump > 0 ? 0.54 * jumping + 0.46 * velocity : undefined,
      stream: f && f.stream > 0 ? 0.4 * clip(f.stream / 0.7) + 0.3 * clip(f.long / 50) + 0.3 * speed : undefined,
      burst: f && f.burst > 0 ? 0.6 * clip(f.burst / 0.55) + 0.4 * speed : undefined,
      rhythm: f?.objects ? 0.55 * rhythm + 0.25 * speed + 0.2 * peak : mode === 'taiko' ? rhythm : undefined,
    };
    if (mode === 'taiko' || mode === 'fruits') workload.tech = 0.4 * rhythm + 0.3 * peak + 0.3 * sr;
    return { s, workload, execution, level: clip(Math.sqrt((s.pp ?? 0) / 1600)) };
  });
  return defs.map(([key, name, hint, guide]) => {
    const rows = perMap
      .flatMap(({ s, workload, execution, level }) => {
        const challenge = workload[key];
        if (challenge == null || !Number.isFinite(challenge)) return [];
        return [{ s, points: 100 * clip(challenge * 0.57 + execution * 0.28 + level * 0.15) }];
      })
      .sort((a, b) => b.points - a.points);
    const best = rows.slice(0, 12);
    return {
      key,
      name,
      hint,
      guide,
      value: best.length < 3 ? null : Math.round(mean(best.map((x) => x.points))),
      n: rows.length,
      examples: best.map((v) => v.s),
    };
  });
}
export const modText = (mods: string[]) =>
  mods
    .slice()
    .sort(
      (a, b) =>
        ['EZ', 'HD', 'HR', 'DT', 'NC', 'HT', 'FL'].indexOf(a) -
        ['EZ', 'HD', 'HR', 'DT', 'NC', 'HT', 'FL'].indexOf(b),
    )
    .join('') || 'NM';
export function modStats(scores: Play[]) {
  const out = new Map<string, { name: string; count: number; pp: number; acc: number }>();
  for (const s of scores) {
    const key = modText(s.mods),
      r = out.get(key) ?? { name: key, count: 0, pp: 0, acc: 0 };
    r.count++;
    r.pp += s.weight ?? 0;
    r.acc += s.acc;
    out.set(key, r);
  }
  return [...out.values()].sort((a, b) => b.count - a.count).map((m) => ({ ...m, acc: m.acc / m.count }));
}
