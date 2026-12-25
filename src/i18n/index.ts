import { en, TranslationKeys } from './en';
import { hi } from './hi';
import { localizeDemoText } from './demoText';
import { formatDate, fromDateString } from '../domain/dates';
import { useAuthStore } from '../store/authStore';
import { useAgentLanguageStore, useUIStore } from '../store/uiStore';

type InterpolationValues = Record<string, string | number>;
const hindiDate = new Intl.DateTimeFormat('hi-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

function interpolate(str: string, values?: InterpolationValues): string {
  if (!values) return str;
  return str.replace(/\{\{(\w+)\}\}/g, (_, key) => String(values[key] ?? `{{${key}}}`));
}

export function useTranslation() {
  const agentUserId = useAuthStore((s) => s.user?.role === 'agent' ? s.user.id : undefined);
  const shopLanguage = useUIStore((s) => s.language);
  const agentLanguage = useAgentLanguageStore((s) => agentUserId ? s.preferences[agentUserId] : undefined);
  const language = agentLanguage ?? shopLanguage;
  const dict = language === 'hi' ? hi : en;

  function t(key: TranslationKeys, values?: InterpolationValues): string {
    const str = dict[key] ?? en[key] ?? key;
    return interpolate(str, values);
  }

  return {
    t, language,
    text: (value?: string, hindiValue?: string) => localizeDemoText(language, value, hindiValue),
    dateLabel: (date: string) => language === 'hi' ? hindiDate.format(fromDateString(date)) : formatDate(date),
  };
}

export type { TranslationKeys };
