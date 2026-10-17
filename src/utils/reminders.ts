const REMINDER_SETTING_PREFIX = 'rotina_magica_reminders_enabled:';
const REMINDER_HISTORY_PREFIX = 'rotina_magica_reminder_history:';
const HISTORY_RETENTION_MS = 9 * 24 * 60 * 60 * 1000;

export function loadFamilyReminderSetting(familyId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(`${REMINDER_SETTING_PREFIX}${familyId}`) === 'true';
  } catch {
    return false;
  }
}

export function saveFamilyReminderSetting(familyId: string, enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${REMINDER_SETTING_PREFIX}${familyId}`, String(enabled));
  } catch {
    // Storage can be disabled or full; reminders remain optional and must not crash settings.
  }
}
function readReminderHistory(familyId: string): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${REMINDER_HISTORY_PREFIX}${familyId}`);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};

    const cutoff = Date.now() - HISTORY_RETENTION_MS;
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(
        ([, timestamp]) => typeof timestamp === 'number' && timestamp >= cutoff
      )
    ) as Record<string, number>;
  } catch {
    return {};
  }
}

export function wasFamilyReminderShown(
  familyId: string,
  missionId: string,
  dateKey: string
): boolean {
  const history = readReminderHistory(familyId);
  return Boolean(history[`${dateKey}:${missionId}`]);
}

export function markFamilyReminderShown(
  familyId: string,
  missionId: string,
  dateKey: string
): void {
  if (typeof window === 'undefined') return;
  try {
    const history = readReminderHistory(familyId);
    history[`${dateKey}:${missionId}`] = Date.now();
    window.localStorage.setItem(`${REMINDER_HISTORY_PREFIX}${familyId}`, JSON.stringify(history));
  } catch {
    // Reminder history is a best-effort UX optimization; storage failures must not break the task flow.
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  return Notification.requestPermission();
}
