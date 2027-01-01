import { translate } from '@/lib/i18n';
import type { Form, TrainingMap } from './types';

export const timeRate = (mods: string[]) =>
  mods.includes('DT') || mods.includes('NC') ? 1.5 : mods.includes('HT') || mods.includes('DC') ? 0.75 : 1;
export function practiceFit(map: TrainingMap, key: string, form?: Form) {
  const rate = timeRate(map.mods);
  const count = map.circles + map.sliders;
  const nps = form ? form.nps * rate : count / Math.max(1, map.duration);
  const sliders = form?.sliders ?? map.sliders / Math.max(1, count);
  const speed = (form?.fastest ?? 0) * rate;
  const peak = (form?.peak ?? 0) * rate;
  const pct = (v: number) => Math.round(v * 100) + '%';
  const pair = (score: number, label: string) => ({ map, score, label });
  if (!form) {
    // Preliminary selection from the metadata of one page. Only these
    // candidates need an object-level pass, capped at one batch of six.
    switch (key) {
      case 'chord':
      case 'speed':
      case 'burst':
      case 'stream':
        return pair(0.7 * nps + (0.3 * map.bpm) / 40, '');
      case 'accuracy':
        return pair(map.od, '');
      case 'stamina':
        return pair(nps * Math.sqrt(Math.min(map.duration, 420)), '');
      case 'reading':
        return pair(map.ar + nps / 5, '');
      case 'tech':
      case 'ln':
        return pair(sliders * 5 + nps / 4, '');
      case 'jump':
      case 'aim':
        return pair((1 - sliders) * map.stars + nps / 5, '');
      default:
        return pair(nps, '');
    }
  }
  switch (key) {
    case 'aim':
      return pair(
        form.aim * rate + 0.8 * form.jump,
        pct(form.jump) + ' ' + translate('прыжков · CS') + ' ' + map.cs.toFixed(1),
      );
    case 'speed':
      return pair(
        0.6 * speed + 0.4 * peak,
        translate('Пик') + ' ' + peak.toFixed(1) + ' ' + translate('объектов/с'),
      );
    case 'accuracy':
      return pair(map.od + form.rhythm, 'OD ' + map.od.toFixed(1) + ' · ' + Math.round(map.bpm) + ' BPM');
    case 'stamina':
      return pair(
        nps * Math.sqrt(Math.min(map.duration, 420)),
        nps.toFixed(1) + ' ' + translate('объектов/с ·') + ' ' + Math.round(map.duration) + ' ' + translate('с'),
      );
    case 'reading':
      return pair(
        (map.mode === 'mania' ? map.cs : map.ar) + nps * 0.25,
        (map.mode === 'mania'
          ? map.cs + 'K'
          : map.mode === 'taiko'
            ? Math.round(map.bpm) + ' BPM'
            : 'AR ' + map.ar.toFixed(1)) +
          ' · ' +
          nps.toFixed(1) +
          ' ' +
          translate('объектов/с'),
      );
    case 'tech':
      return pair(form.rhythm + form.tech + 0.25 * sliders, pct(form.rhythm) + ' ' + translate('смен ритма'));
    case 'jump':
      return pair(form.jump, pct(form.jump) + ' ' + translate('прыжков'));
    case 'stream':
      return pair(
        form.stream,
        pct(form.stream) + ' ' + translate('нот в стримах · до') + ' ' + form.long + ' ' + translate('подряд'),
      );
    case 'burst':
      return pair(form.burst, pct(form.burst) + ' ' + translate('нот в бёрстах'));
    case 'rhythm':
      return pair(form.rhythm, pct(form.rhythm) + ' ' + translate('смен ритма'));
    case 'chord':
      return pair(form.mode === 3 ? form.tech : 0, pct(form.tech) + ' ' + translate('одновременных нот'));
    case 'ln':
      return pair(form.mode === 3 ? form.hold : 0, pct(form.hold) + ' ' + translate('удержаний'));
    default:
      return pair(0, '');
  }
}
