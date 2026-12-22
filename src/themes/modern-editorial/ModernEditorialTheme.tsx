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

export function ModernEditorialTheme({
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
    <div className="min-h-screen bg-[#FAFAFA] text-[#0F0F0F]" data-theme="modern-editorial">
      {/* Magazine Masthead */}
      <header className="border-b-2 border-[#0F0F0F] bg-[#FAFAFA]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4">
          <span className="hidden sm:inline shrink-0 font-mono-tabular text-[11px] uppercase tracking-[0.22em] text-[#C83E2B]">
            Special Wedding Edition
          </span>
          <span className="min-w-0 truncate font-bodoni text-base sm:text-2xl font-semibold tracking-tight">
            THE MARRIAGE MONOGRAPH
          </span>
          <div className="shrink-0">
            <AmbientMusicController music={invitation.music} variant="light" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pb-20">
        {/* Broadsheet Cover */}
        <section className="border-b border-neutral-300 py-12 lg:py-16">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs uppercase tracking-widest text-neutral-500">
            <span>{pickText(invitation.couple.parentsNote, activeLanguage)}</span>
            <span>{pickText(invitation.hero.dateDisplay, activeLanguage)}</span>
          </div>

          <h1 className="mt-6 font-bodoni text-5xl sm:text-7xl lg:text-8xl font-normal tracking-tight leading-[0.98] text-balance">
            {pickText(invitation.couple.partner1, activeLanguage)}{' '}
            <span className="italic text-[#C83E2B]">&amp;</span>{' '}
            {pickText(invitation.couple.partner2, activeLanguage)}
          </h1>

          {guestNameParam && (
            <p className="mt-4 font-source-serif text-lg italic text-[#C83E2B]">
              Complimentary Issue Addressed to {guestNameParam}
            </p>
          )}

          <div className="mt-10 grid gap-8 lg:grid-cols-[1.4fr_0.6fr]">
            <div>
              <div className="aspect-[4/3] overflow-hidden bg-neutral-200">
                <ImageWithFallback
                  src={invitation.hero.heroImageUrl}
                  alt="Editorial cover plate"
                  eager
                  className="h-full w-full object-cover"
                />
              </div>
              <p className="mt-2 font-source-serif text-xs italic text-neutral-500">
                Cover Plate — {pickText(invitation.venue.name, activeLanguage)}
              </p>
            </div>

            <div className="flex flex-col justify-between border-t border-neutral-300 pt-6 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
              <div>
                <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#C83E2B]">
                  Editor’s Note
                </p>
                <p className="mt-4 font-source-serif text-lg leading-relaxed text-neutral-800 first-letter:float-left first-letter:mr-3 first-letter:font-bodoni first-letter:text-5xl first-letter:leading-none">
                  {pickText(invitation.hero.invitationWording, activeLanguage)}
                </p>
              </div>

              <div className="mt-8 border-t border-neutral-300 pt-6">
                <p className="font-mono-tabular text-[11px] uppercase tracking-widest text-neutral-500">
                  Issue Countdown
                </p>
                <p className="mt-2 font-mono-tabular text-2xl font-medium">
                  {countdown.days}d · {padTwo(countdown.hours)}h · {padTwo(countdown.minutes)}m ·{' '}
                  {padTwo(countdown.seconds)}s
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Essay (2-Column Broadsheet) */}
        {invitation.story.enabled && (
          <section className="border-b border-neutral-300 py-14">
            <h2 className="font-bodoni text-3xl sm:text-4xl">
              {pickText(invitation.story.title, activeLanguage)}
            </h2>
            <div className="mt-8 grid gap-10 md:grid-cols-2">
              {invitation.story.chapters.map((ch) => (
                <article key={ch.id}>
                  <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#C83E2B]">
                    {ch.year}
                  </p>
                  <h3 className="mt-2 font-bodoni text-2xl">{pickText(ch.title, activeLanguage)}</h3>
                  <p className="mt-3 font-source-serif text-base leading-[1.8] text-neutral-700">
                    {pickText(ch.body, activeLanguage)}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Program + Plates */}
        <section className="grid gap-12 border-b border-neutral-300 py-14 lg:grid-cols-[0.45fr_0.55fr]">
          <div>
            <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#C83E2B]">Program</p>
            <div className="mt-6 divide-y divide-neutral-300 border-t border-b border-neutral-300">
              {invitation.events.map((ev) => {
                const dt = formatEventDateTime(ev.dateTimeIso, invitation.timezone);
                return (
                  <div key={ev.id} className="py-5">
                    <p className="font-mono-tabular text-xs text-neutral-500">{dt.dateLabel} · {dt.timeLabel}</p>
                    <h3 className="mt-1 font-bodoni text-2xl">{pickText(ev.title, activeLanguage)}</h3>
                    <p className="mt-1 font-sans-ui text-xs text-neutral-600">{ev.venueName}</p>
                    <p className="mt-2 font-source-serif text-sm text-neutral-700">
                      {pickText(ev.description, activeLanguage)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#C83E2B]">
              Figure Plates
            </p>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              {invitation.gallery.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="text-left group"
                >
                  <div className="aspect-[3/4] overflow-hidden bg-neutral-200">
                    <ImageWithFallback
                      src={item.url}
                      alt={pickText(item.caption, activeLanguage) || `Figure ${idx + 1}`}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                  </div>
                  <p className="mt-2 font-source-serif text-xs italic text-neutral-600">
                    {pickText(item.caption, activeLanguage)}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Tear-Sheet Reply & Venue */}
        <section className="grid gap-12 py-14 lg:grid-cols-2">
          <div>
            <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#C83E2B]">Venue</p>
            <h2 className="mt-2 font-bodoni text-3xl">{pickText(invitation.venue.name, activeLanguage)}</h2>
            <p className="mt-2 font-sans-ui text-sm text-neutral-600">{pickText(invitation.venue.address, activeLanguage)}</p>
            <p className="mt-4 font-source-serif text-base leading-relaxed text-neutral-700">
              {pickText(invitation.venue.directions, activeLanguage)}
            </p>
            {safeMapUrl && (
              <a
                href={safeMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 font-mono-tabular text-xs uppercase tracking-wider text-[#C83E2B] underline"
              >
                <span>Open Map</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {invitation.rsvpSettings.enabled && (
            <div className="border-2 border-[#0F0F0F] bg-white p-8">
              <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#C83E2B]">Reply Card</p>
              <h2 className="mt-1 font-bodoni text-3xl">R.S.V.P.</h2>
              {rsvp.submitted ? (
                <div className="mt-5 border border-[#0F0F0F] p-4">
                  <div className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4 text-[#C83E2B]" />
                    <span>Reply logged for {rsvp.submitted.guestName}</span>
                  </div>
                  <button type="button" onClick={rsvp.resetForm} className="mt-2 text-xs underline">
                    New reply
                  </button>
                </div>
              ) : (
                <form onSubmit={rsvp.handleSubmit} noValidate className="mt-5 space-y-4 font-sans-ui">
                  <input
                    aria-label="Full Name"
                    placeholder="Full Name *"
                    value={rsvp.guestName}
                    onChange={(e) => rsvp.setGuestName(e.target.value)}
                    className="w-full border border-neutral-300 px-3 py-2.5 text-sm"
                  />
                  {rsvp.errors.guestName && <p className="text-xs text-[#C83E2B]">{rsvp.errors.guestName}</p>}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      aria-label="Email"
                      placeholder="Email"
                      value={rsvp.email}
                      onChange={(e) => rsvp.setEmail(e.target.value)}
                      className="border border-neutral-300 px-3 py-2.5 text-sm"
                    />
                    <input
                      aria-label="Phone"
                      placeholder="Phone"
                      value={rsvp.phone}
                      onChange={(e) => rsvp.setPhone(e.target.value)}
                      className="border border-neutral-300 px-3 py-2.5 text-sm"
                    />
                  </div>
                  {rsvp.errors.phone && <p className="text-xs text-[#C83E2B]">{rsvp.errors.phone}</p>}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      aria-label="Attendance"
                      value={rsvp.attendance}
                      onChange={(e) => rsvp.setAttendance(e.target.value as 'attending' | 'declining' | 'pending')}
                      className="border border-neutral-300 px-3 py-2.5 text-sm"
                    >
                      <option value="attending">Attending</option>
                      <option value="declining">Declining</option>
                    </select>
                    <input
                      aria-label="Guests"
                      type="number"
                      min={1}
                      max={invitation.rsvpSettings.maxPartySize}
                      value={rsvp.guestCount}
                      onChange={(e) => rsvp.setGuestCount(Number(e.target.value))}
                      className="border border-neutral-300 px-3 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={rsvp.submitting}
                    className="w-full bg-[#0F0F0F] py-3 text-xs font-semibold uppercase tracking-widest text-white hover:bg-[#C83E2B] transition-colors"
                  >
                    {rsvp.submitting ? 'Filing...' : 'Submit Reply Card'}
                  </button>
                </form>
              )}
            </div>
          )}
        </section>

        <footer className="border-t-2 border-[#0F0F0F] pt-8 flex flex-wrap justify-between text-xs text-neutral-600">
          <span className="font-source-serif italic">{pickText(invitation.closing.message, activeLanguage)}</span>
          <span className="font-mono-tabular uppercase">{pickText(invitation.closing.signOff, activeLanguage)}</span>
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
