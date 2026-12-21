import { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import type { AttendanceStatus, Invitation, RsvpSubmission } from '../../types/invitation';
import { serializeRsvpsToCsv } from '../../utils/csv';

export type MasterRsvpRow = RsvpSubmission & {
  invitationTitle: string;
  invitationSlug: string;
};

interface AllRsvpsPanelProps {
  rows: MasterRsvpRow[];
  invitations: Invitation[];
  loading: boolean;
  onRefresh: () => void;
  onUpdateStatus: (invitationId: string, rsvpId: string, attendance: AttendanceStatus) => Promise<void>;
  onDelete: (invitationId: string, rsvpId: string) => Promise<void>;
}

export function AllRsvpsPanel({
  rows,
  invitations,
  loading,
  onRefresh,
  onUpdateStatus,
  onDelete,
}: AllRsvpsPanelProps) {
  const [invFilter, setInvFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [search, setSearch] = useState('');

  const filtered = rows.filter((r) => {
    if (invFilter !== 'all' && r.invitationId !== invFilter) return false;
    if (statusFilter !== 'all' && r.attendance !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        r.guestName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.invitationTitle.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const confirmedHeadcount = filtered
    .filter((r) => r.attendance === 'attending')
    .reduce((sum, r) => sum + r.guestCount, 0);

  const handleExportAll = () => {
    const csv = serializeRsvpsToCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `all-invitations-rsvps.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 rounded-xl border border-stone-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-cormorant text-2xl font-semibold text-stone-900">
            Master RSVP Dashboard
          </h2>
          <p className="text-xs text-stone-500">
            View, filter, update, and export guest responses across every Firestore invitation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportAll}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-stone-200 p-4">
          <div className="text-xs text-stone-500">Matching Responses</div>
          <div className="mt-1 font-mono-tabular text-2xl font-semibold">{filtered.length}</div>
        </div>
        <div className="rounded-lg border border-stone-200 p-4">
          <div className="text-xs text-stone-500">Confirmed Headcount</div>
          <div className="mt-1 font-mono-tabular text-2xl font-semibold text-emerald-700">
            {confirmedHeadcount}
          </div>
        </div>
        <div className="rounded-lg border border-stone-200 p-4">
          <div className="text-xs text-stone-500">Declining</div>
          <div className="mt-1 font-mono-tabular text-2xl font-semibold text-stone-700">
            {filtered.filter((r) => r.attendance === 'declining').length}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search guest, email, phone, couple..."
          className="min-w-[220px] flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
        />
        <select
          aria-label="Filter by invitation"
          value={invFilter}
          onChange={(e) => setInvFilter(e.target.value)}
          className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Invitations</option>
          {invitations.map((inv) => (
            <option key={inv.id} value={inv.id}>
              {inv.couple.partner1.en} &amp; {inv.couple.partner2.en}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by attendance status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | AttendanceStatus)}
          className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="attending">Attending</option>
          <option value="declining">Declining</option>
          <option value="pending">Pending</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-300 p-8 text-center text-xs text-stone-500">
          {loading ? 'Loading RSVPs across all invitations...' : 'No RSVPs match the selected filters.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-stone-200">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 bg-stone-50 text-stone-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Invitation</th>
                <th className="px-4 py-3 font-semibold">Guest</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Seats</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">Meal / Note</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {filtered.map((r) => (
                <tr key={`${r.invitationId}-${r.id}`}>
                  <td className="px-4 py-3 text-stone-700 whitespace-nowrap">
                    <div className="font-medium">{r.invitationTitle}</div>
                    <div className="text-[11px] text-stone-400">/{r.invitationSlug}</div>
                  </td>
                  <td className="px-4 py-3 font-medium text-stone-900">{r.guestName}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Attendance status for ${r.guestName}`}
                      value={r.attendance}
                      onChange={(e) =>
                        onUpdateStatus(r.invitationId, r.id, e.target.value as AttendanceStatus)
                      }
                      className="rounded border border-stone-300 bg-white px-2 py-1 text-xs capitalize"
                    >
                      <option value="attending">Attending</option>
                      <option value="declining">Declining</option>
                      <option value="pending">Pending</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 font-mono-tabular">{r.guestCount}</td>
                  <td className="px-4 py-3 text-stone-600">{r.email || r.phone || '—'}</td>
                  <td className="px-4 py-3 text-stone-600 max-w-xs truncate">
                    {[r.mealPreference, r.message].filter(Boolean).join(' · ') || '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDelete(r.invitationId, r.id)}
                      className="text-rose-700 hover:underline"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
