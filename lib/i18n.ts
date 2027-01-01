import english from './en.json';

export type Language = 'ru' | 'en';
const translations: Readonly<Record<string, string>> = english;
const listeners = new Set<() => void>();
const preference = 'offset.language';

// The server and the first hydration pass render in Russian. Only a browser
// can update the active locale. Never store request data in this module.
let active: Language = 'ru';
export const language = () => active;
export const locale = () => (active === 'en' ? 'en-US' : 'ru-RU');

export function translate(source: string, lang: Language = active): string {
  return lang === 'en' && Object.hasOwn(translations, source) ? translations[source] : source;
}

export function chooseLanguage(value: Language) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(preference, value);
  } catch {
    /* Storage may be disabled. */
  }
  if (active === value) return;
  active = value;
  for (const notify of listeners) notify();
}

export function subscribeLanguage(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function preferredLanguage(search: string): Language {
  const requested = new URLSearchParams(search).get('lang');
  if (requested === 'ru' || requested === 'en') return requested;
  try {
    const stored = localStorage.getItem(preference);
    if (stored === 'en' || stored === 'ru') return stored;
  } catch {
    /* Fall back to the initial locale. */
  }
  return 'ru';
}
