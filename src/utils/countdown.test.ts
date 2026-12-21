import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCountdown, formatEventDateTime, padTwo, validateTimezone } from './countdown';

test('computeCountdown breaks down future duration accurately', () => {
  const now = Date.UTC(2026, 0, 1, 0, 0, 0);
  const target = new Date(now + (3 * 86400 + 5 * 3600 + 12 * 60 + 9) * 1000).toISOString();
  const result = computeCountdown(target, now);

  assert.equal(result.days, 3);
  assert.equal(result.hours, 5);
  assert.equal(result.minutes, 12);
  assert.equal(result.seconds, 9);
  assert.equal(result.isPast, false);
});

test('computeCountdown clamps past dates cleanly without negative numbers', () => {
  const now = Date.UTC(2026, 5, 10, 12, 0, 0);
  const past = new Date(now - 3600 * 1000).toISOString();
  const result = computeCountdown(past, now);

  assert.equal(result.days, 0);
  assert.equal(result.hours, 0);
  assert.equal(result.isPast, true);
  assert.equal(result.isToday, true);
});

test('formatEventDateTime respects Asia/Kathmandu +05:45 offset', () => {
  const formatted = formatEventDateTime('2027-02-14T04:15:00.000Z', 'Asia/Kathmandu', 'en-US');
  assert.match(formatted.dateLabel, /February 14, 2027/);
  assert.match(formatted.timeLabel, /10:00 AM/);
});

test('validateTimezone falls back to UTC on invalid zone', () => {
  assert.equal(validateTimezone('Asia/Kathmandu'), 'Asia/Kathmandu');
  assert.equal(validateTimezone('Mars/Olympus'), 'UTC');
  assert.equal(padTwo(4), '04');
});
