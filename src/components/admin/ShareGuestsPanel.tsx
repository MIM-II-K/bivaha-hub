import { useState } from 'react';
import { Copy, Check, MessageCircle, Plus, QrCode, Trash2 } from 'lucide-react';
import { QrSharePanel } from '../shared/ShareAndQrModal';
import type { GuestLinkEntry, Invitation } from '../../types/invitation';
import { buildInvitationPath, shouldUseCleanRootUrl } from '../../utils/urlPaths';

interface ShareGuestsPanelProps {
  invitation: Invitation;
  onUpdateGuestLinks: (nextLinks: GuestLinkEntry[]) => void;
  onOpenGuestQr: (entry: GuestLinkEntry) => void;
  onPublishNow: () => void;
  publishing: boolean;
}

function generateToken(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 18);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${base || 'guest'}-${rand}`;
}

export function ShareGuestsPanel({
  invitation,
  onUpdateGuestLinks,
  onOpenGuestQr,
  onPublishNow,
  publishing,
}: ShareGuestsPanelProps) {
  const [newGuestName, setNewGuestName] = useState('');
  const [newMaxGuests, setNewMaxGuests] = useState(2);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const buildGuestUrl = (entry: GuestLinkEntry) => {
    const invPath = buildInvitationPath(invitation.slug, shouldUseCleanRootUrl(invitation));
    return `${origin}${invPath}?invite=${encodeURIComponent(entry.token)}&guest=${encodeURIComponent(entry.guestName)}`;
  };

  const handleAddGuest = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGuestName.trim();
    if (!trimmed) return;
    const entry: GuestLinkEntry = {
      token: generateToken(trimmed),
      guestName: trimmed,
      maxGuests: Math.min(20, Math.max(1, Number(newMaxGuests) || 2)),
    };
    onUpdateGuestLinks([...invitation.guestLinks, entry]);
    setNewGuestName('');
    setNewMaxGuests(2);
  };

  const handleCopyGuest = async (entry: GuestLinkEntry) => {
    const url = buildGuestUrl(entry);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(entry.token);
      window.setTimeout(() => setCopiedToken(null), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedToken(entry.token);
      window.setTimeout(() => setCopiedToken(null), 1800);
    }
  };

  return (
    <div className="space-y-8 p-6">
      <div>
        <h3 className="text-sm font-semibold text-stone-900">Invitation Link &amp; Print-Ready QR Code</h3>
        <p className="mt-1 text-xs text-stone-500">
          Download high-resolution PNG or vector SVG QR codes for printed cards, or share personalized links directly.
        </p>
        <div className="mt-4">
          <QrSharePanel
            invitation={invitation}
            onPublishNow={onPublishNow}
            publishing={publishing}
          />
        </div>
      </div>

      <div className="border-t border-stone-200 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">
              Personalized Guest Links ({invitation.guestLinks.length})
            </h3>
            <p className="mt-0.5 text-xs text-stone-500">
              Create named invite links with unique tokens so each family sees their own greeting and QR code. Remember to click Save Changes after updating links.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddGuest} className="mt-4 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label htmlFor="new-guest-name" className="block text-xs font-medium text-stone-700">
              Guest or Family Name
            </label>
            <input
              id="new-guest-name"
              value={newGuestName}
              onChange={(e) => setNewGuestName(e.target.value)}
              placeholder="e.g., Shrestha Family"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="w-28">
            <label htmlFor="new-guest-max" className="block text-xs font-medium text-stone-700">
              Max Seats
            </label>
            <input
              id="new-guest-max"
              type="number"
              min={1}
              max={20}
              value={newMaxGuests}
              onChange={(e) => setNewMaxGuests(Number(e.target.value) || 1)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-mono-tabular"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Guest Link</span>
          </button>
        </form>

        {invitation.guestLinks.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-stone-300 p-6 text-center text-xs text-stone-500">
            No personalized guest links added yet. Use the form above to generate unique family links and QR codes.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-stone-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 bg-stone-50 text-stone-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Guest / Family</th>
                  <th className="px-4 py-2.5 font-semibold">Token</th>
                  <th className="px-4 py-2.5 font-semibold">Seats</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Share &amp; Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {invitation.guestLinks.map((entry, idx) => {
                  const url = buildGuestUrl(entry);
                  const waHref = `https://wa.me/?text=${encodeURIComponent(
                    `Namaste ${entry.guestName}, you are warmly invited to the wedding celebration of ${invitation.couple.partner1.en} & ${invitation.couple.partner2.en}. Open your invitation: ${url}`,
                  )}`;
                  return (
                    <tr key={entry.token}>
                      <td className="px-4 py-2.5">
                        <input
                          aria-label={`Guest name for ${entry.token}`}
                          value={entry.guestName}
                          onChange={(e) => {
                            const next = [...invitation.guestLinks];
                            next[idx] = { ...entry, guestName: e.target.value };
                            onUpdateGuestLinks(next);
                          }}
                          className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 font-medium text-stone-900 hover:border-stone-300 focus:border-stone-500 focus:bg-white focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-2.5 font-mono-tabular text-stone-500">{entry.token}</td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          min={1}
                          max={20}
                          aria-label={`Max seats for ${entry.guestName}`}
                          value={entry.maxGuests}
                          onChange={(e) => {
                            const next = [...invitation.guestLinks];
                            next[idx] = { ...entry, maxGuests: Math.max(1, Number(e.target.value) || 1) };
                            onUpdateGuestLinks(next);
                          }}
                          className="w-14 rounded border border-stone-200 px-2 py-1 font-mono-tabular"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenGuestQr(entry)}
                            className="inline-flex items-center gap-1 rounded border border-stone-300 px-2 py-1 font-medium text-stone-800 hover:bg-stone-50"
                          >
                            <QrCode className="h-3 w-3" />
                            <span>QR</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyGuest(entry)}
                            className="inline-flex items-center gap-1 rounded border border-stone-300 px-2 py-1 font-medium text-stone-800 hover:bg-stone-50"
                          >
                            {copiedToken === entry.token ? (
                              <Check className="h-3 w-3 text-emerald-700" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>{copiedToken === entry.token ? 'Copied' : 'Copy'}</span>
                          </button>
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Share WhatsApp invite to ${entry.guestName}`}
                            className="inline-flex items-center rounded border border-emerald-200 bg-emerald-50 p-1 text-emerald-800 hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateGuestLinks(
                                invitation.guestLinks.filter((g) => g.token !== entry.token),
                              )
                            }
                            aria-label={`Delete guest link for ${entry.guestName}`}
                            className="inline-flex items-center rounded border border-rose-200 p-1 text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
