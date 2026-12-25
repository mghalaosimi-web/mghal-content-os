import { describe, it, expect } from 'vitest';
import {
  AutonomousScheduler,
  assertValidTimezone,
  parseTimeSlot,
} from '@/modules/agent/scheduler-engine';

describe('AutonomousScheduler — Deterministic IANA Timezone (Asia/Aden) & Boundaries', () => {
  // Asia/Aden is permanently UTC+3 (no DST)

  it('schedules today when current time is 1 minute before configured slot in Asia/Aden', () => {
    // 2026-12-25 20:59 Asia/Aden == 2026-12-25T17:59:00.000Z
    const now = new Date('2026-12-25T17:59:00.000Z');
    const next = AutonomousScheduler.calculateNextRunTime(['21:00'], 'Asia/Aden', now);
    // 2026-12-25 21:00 Asia/Aden == 2026-12-25T18:00:00.000Z
    expect(next).toBe('2026-12-25T18:00:00.000Z');
  });

  it('rolls over to next day when current time is exactly at the configured slot minute', () => {
    // 2026-12-25 21:00 Asia/Aden == 2026-12-25T18:00:00.000Z
    const now = new Date('2026-12-25T18:00:00.000Z');
    const next = AutonomousScheduler.calculateNextRunTime(['21:00'], 'Asia/Aden', now);
    expect(next).toBe('2026-12-26T18:00:00.000Z');
  });

  it('rolls over to next day when current time is 1 minute after the configured slot', () => {
    // 2026-12-25 21:01 Asia/Aden == 2026-12-25T18:01:00.000Z
    const now = new Date('2026-12-25T18:01:00.000Z');
    const next = AutonomousScheduler.calculateNextRunTime(['21:00'], 'Asia/Aden', now);
    expect(next).toBe('2026-12-26T18:00:00.000Z');
  });

  it('picks the next upcoming slot among multiple unsorted daily slots', () => {
    // 2026-12-25 13:30 Asia/Aden == 2026-12-25T10:30:00.000Z
    const now = new Date('2026-12-25T10:30:00.000Z');
    const next = AutonomousScheduler.calculateNextRunTime(
      ['21:00', '09:00', '14:15'],
      'Asia/Aden',
      now
    );
    // 14:15 Asia/Aden == 11:15Z
    expect(next).toBe('2026-12-25T11:15:00.000Z');
  });

  it('handles UTC vs Asia/Aden date rollover accurately (late UTC evening = next day in Yemen)', () => {
    // 2026-12-25T22:30:00.000Z == 2026-12-26 01:30 Asia/Aden
    const now = new Date('2026-12-25T22:30:00.000Z');
    const next = AutonomousScheduler.calculateNextRunTime(['02:00'], 'Asia/Aden', now);
    // Should be 2026-12-26 02:00 Asia/Aden == 2026-12-25T23:00:00.000Z
    expect(next).toBe('2026-12-25T23:00:00.000Z');
  });

  it('handles DST transitions accurately in DST-observing IANA timezones', () => {
    // America/New_York springs forward on 2026-03-08 (EST UTC-5 -> EDT UTC-4)
    // 2026-03-07 23:30 EST == 2026-03-08T04:30:00.000Z
    const now = new Date('2026-03-08T04:30:00.000Z');
    const next = AutonomousScheduler.calculateNextRunTime(['09:00'], 'America/New_York', now);
    // 2026-03-08 09:00 EDT (UTC-4) == 2026-03-08T13:00:00.000Z
    expect(next).toBe('2026-03-08T13:00:00.000Z');
  });

  it('falls back to +1 hour when times list is empty', () => {
    const now = new Date('2026-12-25T12:00:00.000Z');
    const next = AutonomousScheduler.calculateNextRunTime([], 'Asia/Aden', now);
    expect(next).toBe('2026-12-25T13:00:00.000Z');
  });

  it('rejects invalid HH:mm strings and invalid IANA timezones', () => {
    expect(() => parseTimeSlot('25:00')).toThrow();
    expect(() => parseTimeSlot('9:00')).toThrow();
    expect(() => parseTimeSlot('12:60')).toThrow();
    expect(() => assertValidTimezone('Invalid/Zone_Name')).toThrow();
    expect(() =>
      AutonomousScheduler.calculateNextRunTime(['21:00'], 'Mars/Olympus', new Date())
    ).toThrow();
  });

  it('generates stable and unique SHA-256 idempotency keys', () => {
    const k1 = AutonomousScheduler.generateIdempotencyKey(
      'item-1',
      'FACEBOOK',
      '2026-12-25T18:00:00.000Z'
    );
    const k2 = AutonomousScheduler.generateIdempotencyKey(
      'item-1',
      'FACEBOOK',
      '2026-12-25T18:00:00.000Z'
    );
    const k3 = AutonomousScheduler.generateIdempotencyKey(
      'item-1',
      'INSTAGRAM',
      '2026-12-25T18:00:00.000Z'
    );
    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);
    expect(k1).toHaveLength(64);
  });
});
