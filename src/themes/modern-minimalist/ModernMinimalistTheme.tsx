import { useState } from 'react';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import type { ThemeProps } from '../../types/invitation';
import { formatEventDateTime, padTwo } from '../../utils/countdown';
import { sanitizeExternalUrl } from '../../utils/validation';
import { AccessibleLightbox } from '../../components/shared/AccessibleLightbox';
import { AmbientMusicController } from '../../components/shared/AmbientMusicController';
import { pickText } from '../../components/shared/bilingual';
import { ImageWithFallback } from '../../components/shared/ImageWithFallback';
import { useCountdown } from '../../components/shared/useCountdown';
import { useRsvpForm } from '../../components/shared/useRsvpForm';

export function ModernMinimalistTheme({
  invitation,
  activeLanguage,
  guestNameParam,
  guestTokenParam,
  onSubmitRsvp,
}: ThemeProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const countdown = useCountdown(invitation.eventDateIso);
  const rsvp = useRsvpForm(invitation, onSubmitRsvp, guestNameParam, guestTokenParam);
  const safeMapUrl = sanitizeExternalUrl(invitation.venue.mapUrl);

  return (
    <div className="min-h-screen bg-white text-[#111111] font-sans-ui" data-theme="modern-minimalist">
      {/* Swiss Top Ledger */}
      <header className="border-b border-neutral-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-5">
          <span className="font-mono-tabular text-xs uppercase tracking-widest text-neutral-900">
            {invitation.couple.partner1.en.split(' ')[0]} / {invitation.couple.partner2.en.split(' ')[0]}
          </span>
          <nav className="hidden md:flex items-center gap-8 text-xs font-medium text-neutral-500">
            <a href="#schedule" className="hover:text-neutral-900">Schedule</a>
            <a href="#gallery" className="hover:text-neutral-900">Frames</a>
            <a href="#location" className="hover:text-neutral-900">Location</a>
            <a href="#rsvp" className="hover:text-neutral-900">RSVP</a>
          </nav>
          <div className="flex items-center gap-3">
            <AmbientMusicController music={invitation.music} variant="light" />
            <a
              href="#rsvp"
              className="border border-neutral-900 px-4 py-2 text-xs font-medium hover:bg-neutral-900 hover:text-white transition-colors whitespace-nowrap"
            >
              RSVP
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6">
        {/* 12-Col Swiss Hero */}
        <section className="grid gap-10 border-b border-neutral-200 py-14 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div>
              <p className="font-mono-tabular text-xs tracking-widest text-[#8C7A6B]">
                {pickText(invitation.hero.dateDisplay, activeLanguage)}
              </p>
              {guestNameParam && (
                <p className="mt-4 text-xs text-neutral-500">Prepared for {guestNameParam}</p>
              )}
              <h1 className="mt-6 text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.06] text-balance">
                {pickText(invitation.couple.partner1, activeLanguage)}
                <br />
                &amp; {pickText(invitation.couple.partner2, activeLanguage)}
              </h1>
              <p className="mt-6 max-w-sm text-sm leading-relaxed text-neutral-600">
                {pickText(invitation.hero.invitationWording, activeLanguage)}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-4 gap-2 border-t border-neutral-200 pt-6">
              {[
                { label: 'D', val: countdown.days },
                { label: 'H', val: padTwo(countdown.hours) },
                { label: 'M', val: padTwo(countdown.minutes) },
                { label: 'S', val: padTwo(countdown.seconds) },
              ].map((u) => (
                <div key={u.label}>
                  <div className="font-mono-tabular text-xl font-medium">{u.val}</div>
                  <div className="text-[11px] text-neutral-400">{u.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-100">
              <ImageWithFallback
                src={invitation.hero.heroImageUrl}
                alt="Minimalist wedding portrait"
                eager
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* Story */}
        {invitation.story.enabled && (
          <section className="grid gap-8 border-b border-neutral-200 py-14 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-xs font-mono-tabular uppercase tracking-widest text-[#8C7A6B]">
                {pickText(invitation.story.title, activeLanguage)}
              </h2>
            </div>
            <div className="lg:col-span-8 space-y-6">
              {invitation.story.chapters.map((ch) => (
                <div key={ch.id} className="grid gap-2 sm:grid-cols-[120px_1fr]">
                  <span className="font-mono-tabular text-xs text-neutral-400">{ch.year}</span>
                  <div>
                    <h3 className="text-base font-semibold">{pickText(ch.title, activeLanguage)}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">
                      {pickText(ch.body, activeLanguage)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Schedule Ledger */}
        <section id="schedule" className="border-b border-neutral-200 py-14">
          <h2 className="text-xs font-mono-tabular uppercase tracking-widest text-[#8C7A6B]">Schedule</h2>
          <div className="mt-6 divide-y divide-neutral-200">
            {invitation.events.map((ev) => {
              const dt = formatEventDateTime(ev.dateTimeIso, invitation.timezone);
              return (
                <div key={ev.id} className="grid gap-4 py-6 sm:grid-cols-12 sm:items-baseline">
                  <div className="sm:col-span-3 font-mono-tabular text-xs text-neutral-500">
                    {dt.dateLabel} · {dt.timeLabel}
                  </div>
                  <div className="sm:col-span-4 text-lg font-medium">
                    {pickText(ev.title, activeLanguage)}
                  </div>
                  <div className="sm:col-span-5 text-sm text-neutral-600">
                    <p className="font-medium text-neutral-900">{ev.venueName}</p>
                    <p className="mt-1">{pickText(ev.description, activeLanguage)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Gallery */}
        {invitation.gallery.length > 0 && (
          <section id="gallery" className="border-b border-neutral-200 py-14">
            <h2 className="text-xs font-mono-tabular uppercase tracking-widest text-[#8C7A6B]">Archive</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {invitation.gallery.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="text-left group"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-neutral-100">
                    <ImageWithFallback
                      src={item.url}
                      alt={pickText(item.caption, activeLanguage) || 'Minimalist gallery'}
                      className="h-full w-full object-cover transition-opacity group-hover:opacity-90"
                    />
                  </div>
                  <p className="mt-2 font-mono-tabular text-xs text-neutral-500">
                    {pickText(item.caption, activeLanguage)}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Location + RSVP */}
        <section id="location" className="grid gap-12 py-16 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-xs font-mono-tabular uppercase tracking-widest text-[#8C7A6B]">Location</h2>
            <p className="text-2xl font-semibold">{pickText(invitation.venue.name, activeLanguage)}</p>
            <p className="text-sm text-neutral-600">{pickText(invitation.venue.address, activeLanguage)}</p>
            <p className="text-sm leading-relaxed text-neutral-600">
              {pickText(invitation.venue.directions, activeLanguage)}
            </p>
            {safeMapUrl && (
              <a
                href={safeMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 border-b border-neutral-900 pb-0.5 text-xs font-medium"
              >
                <span>Open Maps</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {invitation.rsvpSettings.enabled && (
            <div id="rsvp" className="lg:col-span-7">
              <h2 className="text-xs font-mono-tabular uppercase tracking-widest text-[#8C7A6B]">R.S.V.P.</h2>
              {rsvp.submitted ? (
                <div className="mt-5 border border-neutral-900 p-6">
                  <div className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Recorded for {rsvp.submitted.guestName}</span>
                  </div>
                  <button type="button" onClick={rsvp.resetForm} className="mt-3 text-xs underline">
                    Edit or add another reply
                  </button>
                </div>
              ) : (
                <form onSubmit={rsvp.handleSubmit} noValidate className="mt-5 space-y-5">
                  <div>
                    <label htmlFor="mm-name" className="block text-xs text-neutral-500">Full Name *</label>
                    <input
                      id="mm-name"
                      value={rsvp.guestName}
                      onChange={(e) => rsvp.setGuestName(e.target.value)}
                      className="mt-1 w-full border-b border-neutral-300 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                    />
                    {rsvp.errors.guestName && <p className="mt-1 text-xs text-red-600">{rsvp.errors.guestName}</p>}
                  </div>
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div>
                      <label htmlFor="mm-email" className="block text-xs text-neutral-500">Email</label>
                      <input
                        id="mm-email"
                        type="email"
                        value={rsvp.email}
                        onChange={(e) => rsvp.setEmail(e.target.value)}
                        className="mt-1 w-full border-b border-neutral-300 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="mm-phone" className="block text-xs text-neutral-500">Phone</label>
                      <input
                        id="mm-phone"
                        value={rsvp.phone}
                        onChange={(e) => rsvp.setPhone(e.target.value)}
                        className="mt-1 w-full border-b border-neutral-300 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                      />
                      {rsvp.errors.phone && <p className="mt-1 text-xs text-red-600">{rsvp.errors.phone}</p>}
                    </div>
                  </div>
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div>
                      <label htmlFor="mm-att" className="block text-xs text-neutral-500">Attendance</label>
                      <select
                        id="mm-att"
                        value={rsvp.attendance}
                        onChange={(e) => rsvp.setAttendance(e.target.value as 'attending' | 'declining' | 'pending')}
                        className="mt-1 w-full border-b border-neutral-300 bg-transparent py-2 text-sm focus:border-neutral-900 focus:outline-none"
                      >
                        <option value="attending">Attending</option>
                        <option value="declining">Unable to Attend</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="mm-cnt" className="block text-xs text-neutral-500">Guests</label>
                      <input
                        id="mm-cnt"
                        type="number"
                        min={1}
                        max={invitation.rsvpSettings.maxPartySize}
                        value={rsvp.guestCount}
                        onChange={(e) => rsvp.setGuestCount(Number(e.target.value))}
                        className="mt-1 w-full border-b border-neutral-300 py-2 text-sm focus:border-neutral-900 focus:outline-none"
                      />
                    </div>
                  </div>
                  {rsvp.submitError && <p className="text-xs text-red-600">{rsvp.submitError}</p>}
                  <button
                    type="submit"
                    disabled={rsvp.submitting}
                    className="bg-neutral-900 px-8 py-3 text-xs font-medium uppercase tracking-widest text-white hover:bg-neutral-700"
                  >
                    {rsvp.submitting ? 'Sending...' : 'Submit'}
                  </button>
                </form>
              )}
            </div>
          )}
        </section>

        <footer className="border-t border-neutral-200 py-10 flex flex-wrap justify-between gap-4 text-xs text-neutral-500">
          <span>{pickText(invitation.closing.message, activeLanguage)}</span>
          <span className="font-mono-tabular">{pickText(invitation.closing.signOff, activeLanguage)}</span>
        </footer>
      </main>

      <AccessibleLightbox
        items={invitation.gallery}
        activeIndex={lightboxIndex}
        activeLanguage={activeLanguage}
        onClose={() => setLightboxIndex(null)}
        onNavigate={setLightboxIndex}
      />
    </div>
  );
}
