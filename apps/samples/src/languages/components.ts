import type { MessagesOverride } from '@umbound/design-system';
import type { Language } from './languages';

/**
 * What the design system's components say by themselves in the translated samples. Only the ones a sample shows: what is
 * left out stays English, so add to it when a sample is translated. It owes nothing to the languages the package tests
 * itself in, as an application's would not.
 */
export const COMPONENTS: Record<Language, MessagesOverride> = {
  de: {
    errorSummary: { title: 'Es gibt ein Problem' },
    toast: { label: 'Benachrichtigungen', dismiss: 'Benachrichtigung schließen' },
  },
  ar: {
    errorSummary: { title: 'هناك مشكلة' },
    toast: { label: 'الإشعارات', dismiss: 'إغلاق الإشعار' },
  },
  pl: {
    errorSummary: { title: 'Wystąpił problem' },
    toast: { label: 'Powiadomienia', dismiss: 'Zamknij powiadomienie' },
  },
  ja: {
    errorSummary: { title: '問題があります' },
    toast: { label: '通知', dismiss: '通知を閉じる' },
  },
  th: {
    errorSummary: { title: 'พบปัญหา' },
    toast: { label: 'การแจ้งเตือน', dismiss: 'ปิดการแจ้งเตือน' },
  },
};
