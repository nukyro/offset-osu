import { sanitizeName } from './normalize';
import {
  DAY,
  type Mode,
  type Page,
  type Play,
  type Player,
  type PlayerLink,
  type Result,
  type Trend,
} from './types';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const current = <T>(data: T, at = Date.now(), stale = false): Result<T> => ({ data, at, stale });

export const isNumberId = (s: string) => /^[1-9]\d{0,9}$/.test(s) && +s <= 2147483647;
export function validName(value: string) {
  const name = value.trim().replace(/^@/, '');
  return name.length >= 1 && name.length <= 32 && /^[a-zA-Z0-9 \[\]_-]+$/.test(name) && !/^\s*$/.test(name);
}

export class Archive {
  constructor(public db: D1Database) {}

  async get<T>(key: string): Promise<Result<T> | undefined> {
    const r = await this.db
      .prepare('SELECT value,updated FROM source_cache WHERE key=?')
      .bind(key)
      .first<{ value: string; updated: number }>();
    if (r) return current(JSON.parse(r.value), r.updated);
  }
  async save(key: string, value: unknown, updated = Date.now()) {
    const serialized = JSON.stringify(value);
    if (serialized.length > 1_500_000) return;
    await this.db
      .prepare(
        'INSERT INTO source_cache(key,updated,value) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated=excluded.updated WHERE excluded.updated>=source_cache.updated',
      )
      .bind(key, updated, serialized)
      .run();
    if (updated % 30 === 0)
      await this.db
        .prepare('DELETE FROM source_cache WHERE updated<?')
        .bind(updated - 30 * DAY)
        .run();
  }
  async cached<T>(key: string, ttl: number, loader: () => Promise<T>, force = false): Promise<Result<T>> {
    const old = await this.get<T>(key);
    if (old && Date.now() - old.at < (force ? Math.min(ttl, 45_000) : ttl)) return old;
    try {
      const result = await loader();
      const fresh = current(result);
      await this.save(key, result, fresh.at);
      return fresh;
    } catch (e) {
      if (old && Date.now() - old.at < 30 * DAY && !(e instanceof ApiError && e.status === 404))
        return { ...old, stale: true };
      throw e;
    }
  }
  async profile(q: string, mode: Mode, force: boolean, load: () => Promise<Player>): Promise<Result<Player>> {
    if (!validName(q)) throw new ApiError(400, 'Введи ник osu! или числовой ID.');
    const byId = isNumberId(q);
    const record = await this.db
      .prepare(
        'SELECT profile,captured FROM player WHERE mode=? AND ' +
          (byId ? 'user=?' : 'key=?') +
          ' ORDER BY captured DESC LIMIT 1',
      )
      .bind(mode, byId ? +q : sanitizeName(q.replace(/^@/, '')))
      .first<{ profile: string; captured: number }>();
    const previous = record ? (JSON.parse(record.profile) as Player) : null;
    if (previous && Date.now() - previous.captured < (force ? 35_000 : 5 * 60_000)) {
      if (Math.floor(Date.now() / DAY) === Math.floor(previous.captured / DAY))
        return current(previous, previous.captured);
    }
    let p: Player;
    try {
      p = await load();
    } catch (e) {
      if (previous && Date.now() - previous.captured < 14 * DAY && !(e instanceof ApiError && e.status === 404))
        return current(previous, previous.captured, true);
      throw e;
    }
    if (byId && p.id !== +q) throw new ApiError(404, 'Такого ID нет в osu!.');
    const rows = [
      this.db
        .prepare(
          'INSERT INTO player(user,mode,name,key,country,pp,rank,captured,profile) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(user,mode) DO UPDATE SET name=excluded.name,key=excluded.key,country=excluded.country,pp=excluded.pp,rank=excluded.rank,captured=excluded.captured,profile=excluded.profile WHERE excluded.captured>=player.captured',
        )
        .bind(p.id, mode, p.name, sanitizeName(p.name), p.country, p.pp, p.rank, p.captured, JSON.stringify(p)),
      this.db
        .prepare(
          'INSERT INTO daily(user,mode,day,pp,rank,accuracy,plays,score,captured) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(user,mode,day) DO UPDATE SET pp=excluded.pp,rank=excluded.rank,accuracy=excluded.accuracy,plays=excluded.plays,score=excluded.score,captured=excluded.captured WHERE excluded.captured>=daily.captured',
        )
        .bind(
          p.id,
          mode,
          new Date(p.captured).toISOString().slice(0, 10),
          p.pp,
          p.rank,
          p.acc,
          p.plays,
          p.score,
          p.captured,
        ),
    ];
    await this.db.batch(rows);
    return current(p, p.captured);
  }
  async history(id: number, mode: Mode): Promise<Trend[]> {
    return (
      await this.db
        .prepare(
          'SELECT day AS date,pp,rank,accuracy AS acc,plays,score FROM daily WHERE user=? AND mode=? ORDER BY day',
        )
        .bind(id, mode)
        .all<Trend>()
    ).results;
  }
  async directory(needle: string, mode: Mode): Promise<PlayerLink[]> {
    return (
      await this.db
        .prepare(
          'SELECT user AS id,name,country,rank,pp FROM player WHERE mode=? AND instr(key,?)>0 ORDER BY captured DESC LIMIT 12',
        )
        .bind(mode, sanitizeName(needle).slice(0, 32))
        .all<PlayerLink>()
    ).results;
  }
  async record(id: number, mode: Mode, items: Play[]) {
    if (!items.length) return;
    // The same play may have different classic and lazer IDs. A play's map and
    // end time identify it across both formats. Do not store raw API records.
    const normalized = items
      .filter((s) => s.date && s.mapId && s.scoreId)
      .map((s) => [s.mapId + '@' + s.date.slice(0, 19), s.mapId, s.date, s.pp, s]);
    const queries = [];
    for (let i = 0; i < normalized.length; i += 50) {
      queries.push(
        this.db
          .prepare(
            "INSERT INTO result(user,mode,play,map,ended,pp,details,captured) SELECT ?,?,json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),json_extract(value,'$[3]'),json_extract(value,'$[4]'),? FROM json_each(?) WHERE true ON CONFLICT(user,mode,play) DO UPDATE SET details=excluded.details,pp=excluded.pp,captured=excluded.captured WHERE excluded.captured>=result.captured AND (result.pp IS NULL OR excluded.pp IS NOT NULL)",
          )
          .bind(id, mode, Date.now(), JSON.stringify(normalized.slice(i, i + 50))),
      );
    }
    if (queries.length) await this.db.batch(queries);
  }
  async archived(id: number, mode: Mode, offset: number): Promise<Page<Play>> {
    const [rows, count] = await this.db.batch<{ details: string; n: number }>([
      this.db
        .prepare('SELECT details FROM result WHERE user=? AND mode=? ORDER BY ended DESC LIMIT 100 OFFSET ?')
        .bind(id, mode, offset),
      this.db.prepare('SELECT COUNT(*) AS n FROM result WHERE user=? AND mode=?').bind(id, mode),
    ]);
    const total = Number(count.results[0].n);
    return { items: rows.results.map((r) => JSON.parse(String(r.details))), total, more: offset + 100 < total };
  }
}
