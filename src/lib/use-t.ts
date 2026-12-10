'use client';

import { useCallback } from 'react';
import { useTahqiq } from '@/store';
import { translate, type I18nKey } from './i18n';

/** `t('nav.home')` بلغة الواجهة الجارية */
export function useT() {
  const lang = useTahqiq((s) => s.lang);
  return useCallback((key: I18nKey) => translate(lang, key), [lang]);
}
