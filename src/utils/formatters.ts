export function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

import type { Language } from '../i18n';

const localeFor = (language: Language) => language === 'pt-BR' ? 'pt-BR' : language;

export function formatDate(value: string, language: Language = 'en') {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(localeFor(language), { month: "short", day: "numeric", year: year !== new Date().getFullYear() ? "numeric" : undefined }).format(new Date(year, month - 1, day));
}

export function formatTimestamp(value: string, language: Language = 'en') {
  return new Intl.DateTimeFormat(localeFor(language), { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function formatRelative(value: string, language: Language = 'en', t: (key: string) => string = (key) => key) {
  const milliseconds = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(milliseconds)) return t("just now");
  const minutes = Math.max(0, Math.floor(milliseconds / 60_000));
  if (minutes < 1) return t("just now");
  if (minutes < 60) return t("{count}m ago").replace('{count}', String(minutes));
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("{count}h ago").replace('{count}', String(hours));
  const days = Math.floor(hours / 24);
  return days < 7 ? t("{count}d ago").replace('{count}', String(days)) : formatDate(value.slice(0, 10), language);
}
