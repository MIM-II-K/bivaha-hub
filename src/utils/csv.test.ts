import test from 'node:test';
import assert from 'node:assert/strict';
import { serializeRsvpsToCsv } from './csv';

test('serializeRsvpsToCsv escapes quotes, commas, and spreadsheet formulas', () => {
  const csv = serializeRsvpsToCsv([
    {
      id: 'r1',
      invitationId: 'inv-1',
      guestName: '=CMD() "Aarav"',
      email: 'aarav@example.com',
      phone: '+977 9800000000',
      attendance: 'attending',
      guestCount: 2,
      attendingEvents: ['Mehendi', 'Vivaha'],
      mealPreference: 'Newari Feast',
      message: 'Best wishes, see you there!',
      guestToken: 'vip-1',
      createdAt: '2026-12-01T10:00:00.000Z',
    },
  ]);

  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[1].startsWith('"\'=CMD() ""Aarav"""'));
  assert.ok(lines[1].includes("'+977 9800000000"));
  assert.ok(lines[1].includes('"Best wishes, see you there!"'));
});
