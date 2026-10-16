import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loadFamilyReminderSetting,
  saveFamilyReminderSetting,
  wasFamilyReminderShown,
  markFamilyReminderShown
} from './reminders.ts';

function withWindow(value: unknown, run: () => void): void {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value });
  try {
    run();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  }
}

test('reminder preferences tolerate unavailable browser storage', () => {
  withWindow({
    localStorage: {
      getItem() { throw new Error('storage disabled'); },
      setItem() { throw new Error('storage disabled'); }
    }
  }, () => {
    assert.equal(loadFamilyReminderSetting('family-1'), false);
    assert.doesNotThrow(() => saveFamilyReminderSetting('family-1', true));
    assert.equal(wasFamilyReminderShown('family-1', 'mission-1', '2026-10-16'), false);
    assert.doesNotThrow(() => markFamilyReminderShown('family-1', 'mission-1', '2026-10-16'));
  });
});

test('reminder history persists and detects a mission already announced', () => {
  const storage = new Map<string, string>();
  withWindow({
    localStorage: {
      getItem(key: string) { return storage.get(key) ?? null; },
      setItem(key: string, value: string) { storage.set(key, value); }
    }
  }, () => {
    assert.equal(loadFamilyReminderSetting('family-2'), false);
    saveFamilyReminderSetting('family-2', true);
    assert.equal(loadFamilyReminderSetting('family-2'), true);
    saveFamilyReminderSetting('family-2', false);
    assert.equal(loadFamilyReminderSetting('family-2'), false);

    assert.equal(wasFamilyReminderShown('family-2', 'mission-7', '2026-10-16'), false);
    markFamilyReminderShown('family-2', 'mission-7', '2026-10-16');
    assert.equal(wasFamilyReminderShown('family-2', 'mission-7', '2026-10-16'), true);
    assert.equal(wasFamilyReminderShown('family-2', 'mission-8', '2026-10-16'), false);
  });
});
