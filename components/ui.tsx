'use client';
import { translate } from '@/lib/i18n';

import { calendar, number, pct, region, thumb } from '@/lib/client';
import { MODES, type MapItem, type Mode, type Play, type PlayerLink } from '@/lib/types';
import {
  AlertCircle,
  Bookmark,
  ChevronDown,
  CircleDot,
  CircleHelp,
  Disc3,
  Drum,
  KeyboardMusic,
  LoaderCircle,
  RefreshCw,
  SearchX,
  X,
} from 'lucide-react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useApp } from './context';

export function Brand() {
  return (
    <span className="brand">
      <img src="/favicon.svg" alt="" width={37} height={38} />
      <b>offset!</b>
    </span>
  );
}
export function Avatar({
  player: p,
  size = 40,
  active = false,
}: {
  player: PlayerLink;
  size?: number;
  active?: boolean;
}) {
  return (
    <span className={'avatar' + (active ? ' active' : '')} style={{ '--size': size + 'px' } as CSSProperties}>
      <span aria-hidden="true">{p.name.slice(0, 1).toUpperCase()}</span>
      <img
        src={'https://a.ppy.sh/' + p.id}
        key={p.id}
        alt=""
        referrerPolicy="no-referrer"
        onError={(e) => {
          e.currentTarget.hidden = true;
        }}
      />
      {active && <i title={translate('Сейчас в сети')} aria-label={translate('Сейчас в сети')} />}
    </span>
  );
}
export function Country({ code, text = false }: { code: string; text?: boolean }) {
  const name = region(code);
  return (
    <span className="country" title={name}>
      {/^[A-Z]{2}$/.test(code) && (
        <img
          src={'/flags/' + code.toLowerCase() + '.svg'}
          alt={text ? '' : name}
          width={22}
          height={16}
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      )}
      {text && <span>{name}</span>}
    </span>
  );
}
export function ModeIcon({ mode }: { mode: Mode }) {
  const Icon = { osu: CircleDot, taiko: Drum, fruits: Disc3, mania: KeyboardMusic }[mode];
  return <Icon size={18} />;
}
export function ModeSelect({ value, onChange }: { value: Mode; onChange: (m: Mode) => void }) {
  return (
    <label className="mode-select">
      <ModeIcon mode={value} />
      <span>{value === 'osu' ? 'osu!standard' : MODES[value]}</span>
      <ChevronDown size={15} />
      <select
        aria-label={translate('Режим игры')}
        value={value}
        onChange={(e) => onChange(e.target.value as Mode)}
      >
        {Object.entries(MODES).map(([k, v]) => (
          <option key={k} value={k}>
            {k === 'osu' ? 'osu!standard' : v}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = el.current!;
    if (!d.open) d.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      d.close();
    };
  }, []);
  return (
    <dialog
      className="modal"
      ref={el}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-labelledby="dialog-title"
      onClick={(e) => {
        if (e.target === el.current) onClose();
      }}
    >
      <div className="dialog-content">
        <div className="dialog-title">
          <h2 id="dialog-title">{title}</h2>
          <button aria-label={translate('Закрыть')} autoFocus className="icon ghost" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Notice({ text, retry }: { text: string; retry?: () => void }) {
  return (
    <div role="alert" className="notice">
      <AlertCircle size={18} />
      <span>{translate(text)}</span>
      {retry && (
        <button onClick={retry} className="text-btn">
          <RefreshCw size={15} /> {translate('Повторить')}
        </button>
      )}
    </div>
  );
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <SearchX size={30} strokeWidth={1.5} />
      <strong>{title}</strong>
      {children && <div>{children}</div>}
    </div>
  );
}
export function Loader({ label = translate('Загружаем данные'), rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div className="loading" aria-label={label} role="status">
      {Array.from({ length: rows }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  );
}
export function Wait({ label }: { label: string }) {
  return (
    <span className="waiting">
      <LoaderCircle className="rotate" size={16} />
      {label}
    </span>
  );
}
export function Help({
  label = translate('Как это считается'),
  onClick,
}: {
  label?: string;
  onClick: () => void;
}) {
  return (
    <button className="help" aria-label={label} title={label} onClick={onClick}>
      <CircleHelp size={17} />
    </button>
  );
}
export function Tabs<T extends string>({
  value,
  labels,
  onChange,
  label,
}: {
  value: T;
  labels: Record<T, string>;
  onChange: (value: T) => void;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const wrap = ref.current,
      selected = wrap?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!wrap || !selected || wrap.scrollWidth <= wrap.clientWidth) return;
    const bounds = wrap.getBoundingClientRect(),
      rect = selected.getBoundingClientRect();
    if (rect.right > bounds.right || rect.left < bounds.left)
      wrap.scrollBy({ left: rect.left - bounds.left - (bounds.width - rect.width) / 2 });
  }, [value]);
  return (
    <div className="switch" role="group" aria-label={label} ref={ref}>
      {(Object.keys(labels) as T[]).map((k) => (
        <button key={k} aria-pressed={k === value} onClick={() => onChange(k)}>
          {translate(labels[k])}
        </button>
      ))}
    </div>
  );
}
export function Cover({ item: m }: { item: MapItem }) {
  return (
    <span className="cover">
      <Disc3 size={21} />
      {!m.nsfw && m.setId > 0 && (
        <img
          key={m.setId}
          src={thumb(m.setId)}
          loading="lazy"
          alt=""
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
}
export function Mods({ mods }: { mods: string[] }) {
  return (
    <span className="mods">
      {(mods.length
        ? [...mods].sort(
            (a, b) =>
              ['EZ', 'HD', 'HR', 'DT', 'NC', 'HT', 'FL'].indexOf(a) -
              ['EZ', 'HD', 'HR', 'DT', 'NC', 'HT', 'FL'].indexOf(b),
          )
        : ['NM']
      ).map((m, i) => (
        <span key={m + i}>{m}</span>
      ))}
    </span>
  );
}
export function stars(s: Play) {
  if (!s.stars && !s.modStars) return '';
  return number(s.modStars ?? s.stars, 2) + '★';
}
export function ScoreGrade({ grade }: { grade: string }) {
  return (
    <span className={'grade grade-' + grade} aria-label={translate('Оценка') + ' ' + grade}>
      {({ XH: 'SS', X: 'SS', SH: 'S' } as Record<string, string>)[grade] || grade}
    </span>
  );
}
export function ScoreRow({ play: s, index, compact = false }: { play: Play; index?: number; compact?: boolean }) {
  const { openPlay } = useApp();
  return (
    <button
      className={'play-row' + (compact ? ' compact' : '')}
      onClick={() => openPlay(s)}
      title={s.title + ' [' + s.version + '] · ' + calendar(s.date)}
    >
      {index != null && <span className="place">{index}</span>}
      <Cover item={s} />
      <span className="song">
        <strong>{s.title}</strong>
        <span>
          {s.artist} <span className="sep">·</span> {s.version}
        </span>
      </span>
      <Mods mods={s.mods} />
      <ScoreGrade grade={s.grade} />
      <span className="accuracy">{pct(s.acc)}</span>
      {!compact && <span className="combo">{number(s.combo)}×</span>}
      <span className="result-pp">
        {s.pp != null ? (
          <>
            {number(s.pp)} <small>pp</small>
          </>
        ) : (
          '—'
        )}
      </span>
    </button>
  );
}
export function SaveMap({ item: m }: { item: MapItem }) {
  const { saved, toggleMap } = useApp();
  const active = saved.some((s) => s.mapId === m.mapId);
  return (
    <button
      className={'icon ' + (active ? 'chosen' : '')}
      aria-label={active ? translate('Убрать карту из избранного') : translate('Сохранить карту')}
      title={active ? translate('Убрать из избранного') : translate('Сохранить карту')}
      aria-pressed={active}
      onClick={() => toggleMap(m)}
    >
      <Bookmark fill={active ? 'currentColor' : 'none'} size={17} />
    </button>
  );
}

export function StatList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="key-values">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
