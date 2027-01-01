'use client';
import { translate, language } from '@/lib/i18n';

import { message, path, request, useRequest } from '@/lib/client';
import { evaluate } from '@/lib/skills';
import type { Extra, Forms, Mode, Page, Play, Player, Tracking } from '@/lib/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ProfileState } from './context';

const EMPTY: Play[] = [];

export function usePlayer(
  q: string,
  mode: Mode,
  refresh: number,
  ready: boolean,
  detailed: boolean,
  secondary = false,
) {
  const result = useRequest<Player>(ready && q ? path('profile', { q, mode }) : null, refresh);
  const player = result.value;
  const id = player?.id;
  const run = Boolean(id && ready);
  const top = useRequest<Page<Play>>(run ? path('scores', { id, mode, kind: 'best' }) : null, refresh);
  const track = useRequest<Tracking>(run && !secondary ? path('track', { id, mode }) : null, refresh);
  const extra = useRequest<Extra>(
    run && !secondary && (detailed || top.at || top.error) ? path('extra', { id, mode }) : null,
    refresh,
  );
  const key = String(id) + '-' + mode;
  const [formsState, setForms] = useState<{ key: string; forms: Forms }>({ key: '', forms: {} });
  const session = useMemo(() => ({ key }), [key]);
  const [analysis, markAnalysis] = useState<{ session: typeof session; pending: boolean; error?: string }>();
  const pending = analysis?.session === session && analysis.pending;
  const mapError = analysis?.session === session ? analysis.error : undefined;
  const controller = useRef<AbortController | null>(null);
  const attempted = useRef('');
  const scores = top.value?.items ?? EMPTY;
  const mapIds = scores
    .slice(0, 100)
    .map((s) => s.mapId)
    .join(',');
  const stored = useRequest<Forms>(run && mapIds ? path('stored', { ids: mapIds }) : null);
  const forms = useMemo(
    () => ({
      ...stored.value,
      ...(formsState.key === key ? formsState.forms : {}),
    }),
    [key, formsState, stored.value],
  );
  const coverage = scores.filter((p) => forms[p.mapId]).length;
  const lang = language();
  const skills = useMemo(
    () =>
      evaluate(scores, mode, forms).map((s) => ({
        ...s,
        name: translate(s.name, lang),
        hint: translate(s.hint, lang),
        guide: translate(s.guide, lang),
      })),
    [scores, mode, forms, lang],
  );
  const analyze = useCallback(
    async (count = 24) => {
      if (pending || controller.current) return;
      const ids = [...new Set(scores.filter((s) => !forms[s.mapId]).map((s) => s.mapId))].slice(0, count);
      if (!ids.length) return;
      const ac = new AbortController();
      controller.current = ac;
      markAnalysis({ session, pending: true });
      let failure: string | undefined;
      try {
        const collected: Forms = {};
        for (let start = 0; start < ids.length; start += 6) {
          const data = await request<Forms>(
            path('charts', { ids: ids.slice(start, start + 6).join(',') }),
            ac.signal,
          );
          if (ac.signal.aborted) return;
          Object.assign(collected, data.data);
          setForms((prev) => ({ key, forms: { ...(prev.key === key ? prev.forms : {}), ...data.data } }));
        }
        if (Object.keys(collected).length < ids.length)
          failure = translate('Часть карт недоступна. Оценки рассчитаны по загруженным данным.');
      } catch (e) {
        if (!ac.signal.aborted) failure = message(e);
      } finally {
        if (!ac.signal.aborted) {
          controller.current = null;
          markAnalysis({ session, pending: false, error: failure });
        }
      }
    },
    [scores, forms, key, session, pending],
  );
  useEffect(() => {
    attempted.current = '';
    return () => {
      controller.current?.abort();
      controller.current = null;
    };
  }, [key]);
  useEffect(() => {
    if (!run || !scores.length || stored.loading || attempted.current === key || pending) return;
    if (coverage >= Math.min(6, scores.length)) return;
    // Skip the automatic map requests if the visitor is already returning
    // to the menu or switching profiles.
    const start = window.setTimeout(() => {
      attempted.current = key;
      void analyze(6);
    }, 180);
    return () => window.clearTimeout(start);
  }, [scores, key, run, pending, coverage, analyze, stored.loading]);
  const tracking = track.value;
  const profile: ProfileState | undefined = player
    ? {
        player,
        scores,
        extra: extra.value,
        track: tracking,
        forms,
        skills,
        coverage,
        fetching: top.loading,
        tracking: track.loading,
        historyLoading: extra.loading,
        stale: !!(result.stale || result.error || top.stale),
        more: !!top.value?.more,
        error: top.error,
        trackError: track.error,
        extraError: extra.error,
        retryScores: top.retry,
        retryTrack: track.retry,
        retryExtra: extra.retry,
        analyze,
        analyzing: pending,
        mapError,
      }
    : undefined;
  return {
    profile,
    loading: result.loading,
    refreshing: result.loading || top.loading || track.loading || extra.loading,
    error: result.error,
    retry: result.retry,
    fetched: result.at,
  };
}
