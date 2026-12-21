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

function CelestialStarCrest() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true">
      <circle cx="28" cy="28" r="24" stroke="#C996A6" strokeWidth="0.9" strokeOpacity="0.6" />
      <path d="M28 8 L31 25 L48 28 L31 31 L28 48 L25 31 L8 28 L25 25 Z" stroke="#C996A6" strokeWidth="1" />
      <circle cx="42" cy="14" r="1.5" fill="#C996A6" />
      <circle cx="14" cy="42" r="1.5" fill="#C996A6" />
    </svg>
  );
}

export function FairytaleDreamTheme({
  invitation,
  activeLanguage,
  guestNameParam,
  guestTokenParam,
  onSubmitRsvp,
}: ThemeProps) {
  const skipParam =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';
  const [entered, setEntered] = useState(!invitation.hero.introEnabled || skipParam);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const countdown = useCountdown(invitation.eventDateIso);
  const rsvp = useRsvpForm(invitation, onSubmitRsvp, guestNameParam, guestTokenParam);
  const safeMapUrl = sanitizeExternalUrl(invitation.venue.mapUrl);

  if (!entered) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#1E1B3A] px-6 text-[#F7F5FA]">
        <div className="max-w-md rounded-t-[160px] rounded-b-3xl border border-[#C996A6]/40 bg-[#27234B] p-12 text-center">
          <div className="mx-auto flex justify-center"><CelestialStarCrest /></div>
          <p className="mt-5 font-cormorant text-sm tracking-[0.25em] uppercase text-[#C996A6]">
            {pickText(invitation.hero.introTitle, activeLanguage)}
          </p>
          <h1 className="mt-3 font-fraunces text-4xl font-normal italic">
            {pickText(invitation.couple.partner1, activeLanguage)} &amp;{' '}
            {pickText(invitation.couple.partner2, activeLanguage)}
          </h1>
          <div className="mt-8 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setEntered(true)}
              className="rounded-full bg-[#C996A6] px-7 py-3 font-sans-ui text-xs font-semibold text-[#1E1B3A] hover:bg-[#D9AABB]"
            >
              Open Storybook
            </button>
            <button
              type="button"
              onClick={() => setEntered(true)}
              className="rounded-full border border-[#C996A6]/40 px-4 py-3 text-xs text-[#F7F5FA]/80"
            >
              Skip
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F5FA] text-[#1E1B3A]" data-theme="fairytale-dream">
      <header className="border-b border-[#1E1B3A]/10 bg-[#F7F5FA]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <span className="font-fraunces text-lg italic text-[#1E1B3A]">
            {invitation.couple.partner1.en.split(' ')[0]} &amp; {invitation.couple.partner2.en.split(' ')[0]}
          </span>
          <nav className="hidden sm:flex gap-6 font-sans-ui text-xs text-[#4C476D]">
            <a href="#storybook">Storybook</a>
            <a href="#chapters">Evening</a>
            <a href="#rsvp">RSVP</a>
          </nav>
          <AmbientMusicController music={invitation.music} variant="light" />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-20">
        {/* Celestial Storybook Hero */}
        <section className="py-14 text-center">
          <div className="mx-auto flex justify-center"><CelestialStarCrest /></div>
          {guestNameParam && (
            <p className="mt-4 font-cormorant text-lg italic text-[#9C6578]">
              Written especially for {guestNameParam}
            </p>
          )}
          <h1 className="mt-4 font-fraunces text-4xl sm:text-6xl font-normal text-[#1E1B3A] text-balance">
            {pickText(invitation.couple.partner1, activeLanguage)}{' '}
            <span className="italic text-[#9C6578]">&amp;</span>{' '}
            {pickText(invitation.couple.partner2, activeLanguage)}
          </h1>
          <p className="mt-3 font-cormorant text-xl italic text-[#4C476D]">
            {pickText(invitation.hero.dateDisplay, activeLanguage)}
          </p>

          <div className="mx-auto mt-10 max-w-md rounded-t-[200px] rounded-b-2xl border border-[#C996A6]/60 bg-white p-3 shadow-sm">
            <div className="aspect-[3/4] overflow-hidden rounded-t-[190px] rounded-b-xl">
              <ImageWithFallback
                src={invitation.hero.heroImageUrl}
                alt="Fairytale evening portrait"
                eager
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <p className="mx-auto mt-9 max-w-xl font-cormorant text-xl leading-relaxed text-[#383459]">
            {pickText(invitation.hero.invitationWording, activeLanguage)}
          </p>
        </section>

        {/* Starlight Countdown */}
        <section className="rounded-3xl bg-[#1E1B3A] p-8 text-center text-[#F7F5FA]">
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Days', val: countdown.days },
              { label: 'Hours', val: padTwo(countdown.hours) },
              { label: 'Minutes', val: padTwo(countdown.minutes) },
              { label: 'Seconds', val: padTwo(countdown.seconds) },
            ].map((u) => (
              <div key={u.label}>
                <div className="font-fraunces text-2xl sm:text-4xl text-[#E5C1CD] tabular-nums">{u.val}</div>
                <div className="mt-1 font-sans-ui text-[11px] uppercase tracking-widest text-[#F7F5FA]/70">
                  {u.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Storybook Chapters */}
        {invitation.story.enabled && (
          <section id="storybook" className="my-14 space-y-6">
            <h2 className="text-center font-fraunces text-3xl">{pickText(invitation.story.title, activeLanguage)}</h2>
            {invitation.story.chapters.map((ch) => (
              <div key={ch.id} className="rounded-2xl border border-[#C996A6]/35 bg-white p-7 text-center">
                <p className="font-sans-ui text-xs uppercase tracking-widest text-[#9C6578]">{ch.year}</p>
                <h3 className="mt-2 font-fraunces text-2xl">{pickText(ch.title, activeLanguage)}</h3>
                <p className="mx-auto mt-3 max-w-xl font-cormorant text-lg text-[#4C476D]">
                  {pickText(ch.body, activeLanguage)}
                </p>
              </div>
            ))}
          </section>
        )}

        {/* Events */}
        <section id="chapters" className="my-14 grid gap-6 md:grid-cols-2">
          {invitation.events.map((ev) => {
            const dt = formatEventDateTime(ev.dateTimeIso, invitation.timezone);
            return (
              <article key={ev.id} className="rounded-2xl border border-[#C996A6]/40 bg-white p-7">
                <p className="font-sans-ui text-xs uppercase tracking-widest text-[#9C6578]">
                  {dt.dateLabel} · {dt.timeLabel}
                </p>
                <h3 className="mt-2 font-fraunces text-2xl">{pickText(ev.title, activeLanguage)}</h3>
                <p className="mt-1 font-sans-ui text-xs text-[#4C476D]">{ev.venueName}</p>
                <p className="mt-3 font-cormorant text-lg text-[#383459]">{pickText(ev.description, activeLanguage)}</p>
              </article>
            );
          })}
        </section>

        {/* Gallery */}
        {invitation.gallery.length > 0 && (
          <section className="my-14 grid gap-5 sm:grid-cols-2">
            {invitation.gallery.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="rounded-2xl border border-[#C996A6]/35 bg-white p-3 text-left"
              >
                <div className="aspect-[4/3] overflow-hidden rounded-xl">
                  <ImageWithFallback
                    src={item.url}
                    alt={pickText(item.caption, activeLanguage) || 'Storybook frame'}
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="mt-2 font-cormorant text-base italic text-[#4C476D]">
                  {pickText(item.caption, activeLanguage)}
                </p>
              </button>
            ))}
          </section>
        )}

        {/* Venue & RSVP */}
        <section id="rsvp" className="mt-14 grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#C996A6]/35 bg-white p-8">
            <h2 className="font-fraunces text-2xl">{pickText(invitation.venue.name, activeLanguage)}</h2>
            <p className="mt-2 font-sans-ui text-sm text-[#4C476D]">{pickText(invitation.venue.address, activeLanguage)}</p>
            <p className="mt-4 font-cormorant text-lg text-[#383459]">{pickText(invitation.venue.directions, activeLanguage)}</p>
            {safeMapUrl && (
              <a
                href={safeMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-[#1E1B3A] px-5 py-2 text-xs font-medium"
              >
                <span>Château Directions</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {invitation.rsvpSettings.enabled && (
            <div className="rounded-2xl border border-[#C996A6]/45 bg-white p-8">
              <h2 className="font-fraunces text-2xl">Twilight R.S.V.P.</h2>
              {rsvp.submitted ? (
                <div className="mt-5 rounded-xl bg-[#F7F5FA] p-5">
                  <div className="flex items-center gap-2 text-[#1E1B3A]">
                    <CheckCircle2 className="h-5 w-5 text-[#9C6578]" />
                    <span>Recorded for {rsvp.submitted.guestName}</span>
                  </div>
                  <button type="button" onClick={rsvp.resetForm} className="mt-3 text-xs underline">
                    Edit reply
                  </button>
                </div>
              ) : (
                <form onSubmit={rsvp.handleSubmit} noValidate className="mt-5 space-y-4 font-sans-ui">
                  <input
                    aria-label="Full Name"
                    placeholder="Full Name *"
                    value={rsvp.guestName}
                    onChange={(e) => rsvp.setGuestName(e.target.value)}
                    className="w-full rounded-lg border border-[#C996A6]/45 px-3.5 py-2.5 text-sm"
                  />
                  {rsvp.errors.guestName && <p className="text-xs text-rose-700">{rsvp.errors.guestName}</p>}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      aria-label="Email"
                      placeholder="Email"
                      value={rsvp.email}
                      onChange={(e) => rsvp.setEmail(e.target.value)}
                      className="rounded-lg border border-[#C996A6]/45 px-3.5 py-2.5 text-sm"
                    />
                    <input
                      aria-label="Phone"
                      placeholder="Phone"
                      value={rsvp.phone}
                      onChange={(e) => rsvp.setPhone(e.target.value)}
                      className="rounded-lg border border-[#C996A6]/45 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  {rsvp.errors.phone && <p className="text-xs text-rose-700">{rsvp.errors.phone}</p>}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      aria-label="Attendance"
                      value={rsvp.attendance}
                      onChange={(e) => rsvp.setAttendance(e.target.value as 'attending' | 'declining' | 'pending')}
                      className="rounded-lg border border-[#C996A6]/45 px-3.5 py-2.5 text-sm"
                    >
                      <option value="attending">Joyfully Attending</option>
                      <option value="declining">Respectfully Declining</option>
                    </select>
                    <input
                      aria-label="Guests"
                      type="number"
                      min={1}
                      max={invitation.rsvpSettings.maxPartySize}
                      value={rsvp.guestCount}
                      onChange={(e) => rsvp.setGuestCount(Number(e.target.value))}
                      className="rounded-lg border border-[#C996A6]/45 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={rsvp.submitting}
                    className="w-full rounded-full bg-[#1E1B3A] py-3 text-xs font-semibold uppercase tracking-widest text-white hover:bg-[#2C2854]"
                  >
                    {rsvp.submitting ? 'Sending...' : 'Confirm Attendance'}
                  </button>
                </form>
              )}
            </div>
          )}
        </section>

        <footer className="mt-16 text-center">
          <p className="font-fraunces text-2xl italic">{pickText(invitation.closing.title, activeLanguage)}</p>
          <p className="mt-2 font-sans-ui text-xs text-[#4C476D]">{pickText(invitation.closing.signOff, activeLanguage)}</p>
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
