import type { RsvpSubmission } from '../types/invitation';

function escapeCsvCell(raw: string): string {
  const str = String(raw ?? '');
  // Prevent CSV formula injection in Excel/Sheets when exporting untrusted guest input
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function serializeRsvpsToCsv(rsvps: RsvpSubmission[]): string {
  const headers = [
    'Guest Name',
    'Attendance',
    'Guest Count',
    'Email',
    'Phone',
    'Events',
    'Meal Preference',
    'Message',
    'Guest Link Token',
    'Submitted At',
  ];

  const rows = rsvps.map((r) => [
    escapeCsvCell(r.guestName),
    escapeCsvCell(r.attendance),
    escapeCsvCell(String(r.guestCount)),
    escapeCsvCell(r.email),
    escapeCsvCell(r.phone),
    escapeCsvCell(r.attendingEvents.join('; ')),
    escapeCsvCell(r.mealPreference),
    escapeCsvCell(r.message),
    escapeCsvCell(r.guestToken ?? ''),
    escapeCsvCell(r.createdAt),
  ]);

  return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
}
