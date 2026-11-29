import { en, TranslationKeys } from './en';
import { hi } from './hi';
import { useUIStore } from '../store/uiStore';

type InterpolationValues = Record<string, string | number>;

function interpolate(str: string, values?: InterpolationValues): string {
  if (!values) return str;
  return str.replace(/\{\{(\w+)\}\}/g, (_, key) => String(values[key] ?? `{{${key}}}`));
}

export function useTranslation() {
  const language = useUIStore((s) => s.language);
  const dict = language === 'hi' ? hi : en;

  function t(key: TranslationKeys, values?: InterpolationValues): string {
    const str = dict[key] ?? en[key] ?? key;
    return interpolate(str, values);
  }

  return { t, language };
}

export type { TranslationKeys };
