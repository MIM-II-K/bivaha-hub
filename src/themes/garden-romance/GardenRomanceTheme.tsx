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

function BotanicalSprig() {
  return (
    <svg width="48" height="24" viewBox="0 0 48 24" fill="none" aria-hidden="true">
      <path d="M4 20 C14 14, 28 8, 44 4" stroke="#3B5241" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M16 14 C14 8, 18 4, 22 7" stroke="#B56576" strokeWidth="1" fill="none" />
      <path d="M28 9 C27 3, 33 1, 35 6" stroke="#3B5241" strokeWidth="1" fill="none" />
    </svg>
  );
}

export function GardenRomanceTheme({
  invitation,
  activeLanguage,
  guestNameParam,
  guestTokenParam,
  onSubmitRsvp,
}: ThemeProps) {
  const skipParam =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';
  const [opened, setOpened] = useState(!invitation.hero.introEnabled || skipParam);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const countdown = useCountdown(invitation.eventDateIso);
  const rsvp = useRsvpForm(invitation, onSubmitRsvp, guestNameParam, guestTokenParam);
  const safeMapUrl = sanitizeExternalUrl(invitation.venue.mapUrl);

  if (!opened) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F7F2] px-6 text-[#27382B]">
        <div className="max-w-md rounded-3xl border border-[#3B5241]/20 bg-white/90 p-10 text-center shadow-sm">
          <div className="mx-auto flex justify-center"><BotanicalSprig /></div>
          <p className="mt-4 font-dm text-xs tracking-widest uppercase text-[#B56576]">
            {pickText(invitation.hero.introTitle, activeLanguage)}
          </p>
          <h1 className="mt-3 font-fraunces text-4xl font-medium italic">
            {pickText(invitation.couple.partner1, activeLanguage)} &amp;{' '}
            {pickText(invitation.couple.partner2, activeLanguage)}
          </h1>
          <div className="mt-7 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setOpened(true)}
              className="rounded-full bg-[#3B5241] px-7 py-3 font-dm text-xs font-medium text-white hover:bg-[#2B3E30]"
            >
              Open Garden Suite
            </button>
            <button
              type="button"
              onClick={() => setOpened(true)}
              className="rounded-full border border-[#3B5241]/25 px-5 py-3 font-dm text-xs text-[#3B5241]"
            >
              Skip
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7F2] text-[#27382B] font-dm" data-theme="garden-romance">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <span className="font-fraunces text-xl italic text-[#3B5241]">
          {invitation.couple.partner1.en.split(' ')[0]} &amp; {invitation.couple.partner2.en.split(' ')[0]}
        </span>
        <nav className="hidden sm:flex gap-6 text-xs font-medium text-[#4D6352]">
          <a href="#story">Story</a>
          <a href="#garden-events">Gatherings</a>
          <a href="#gallery">Album</a>
          <a href="#rsvp">RSVP</a>
        </nav>
        <AmbientMusicController music={invitation.music} variant="light" />
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-20">
        {/* Soft Botanical Arch Hero */}
        <section className="rounded-[2rem] border border-[#3B5241]/15 bg-white p-6 sm:p-12 shadow-sm">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <BotanicalSprig />
              {guestNameParam && (
                <p className="mt-3 text-sm text-[#B56576]">Dearest {guestNameParam},</p>
              )}
              <h1 className="mt-3 font-fraunces text-4xl sm:text-5xl font-medium leading-[1.12] text-[#27382B] text-balance">
                {pickText(invitation.couple.partner1, activeLanguage)}{' '}
                <span className="italic text-[#B56576]">&amp;</span>{' '}
                {pickText(invitation.couple.partner2, activeLanguage)}
              </h1>
              <p className="mt-3 text-xs tracking-widest uppercase text-[#5C7361]">
                {pickText(invitation.hero.dateDisplay, activeLanguage)}
              </p>
              <p className="mt-5 text-base leading-relaxed text-[#435648]">
                {pickText(invitation.hero.invitationWording, activeLanguage)}
              </p>
              <a
                href="#rsvp"
                className="mt-7 inline-block rounded-full bg-[#3B5241] px-7 py-3 text-xs font-medium text-white hover:bg-[#2B3E30]"
              >
                RSVP for the Garden
              </a>
            </div>
            <div className="overflow-hidden rounded-[1.5rem] aspect-[16/11]">
              <ImageWithFallback
                src={invitation.hero.heroImageUrl}
                alt="Garden wedding terrace"
                eager
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* Botanical Countdown */}
        <section className="my-12 grid grid-cols-4 gap-3 sm:gap-5">
          {[
            { label: 'Days', val: countdown.days },
            { label: 'Hours', val: padTwo(countdown.hours) },
            { label: 'Minutes', val: padTwo(countdown.minutes) },
            { label: 'Seconds', val: padTwo(countdown.seconds) },
          ].map((u) => (
            <div key={u.label} className="rounded-2xl border border-[#3B5241]/15 bg-white py-5 text-center">
              <div className="font-fraunces text-2xl sm:text-3xl text-[#3B5241] tabular-nums">{u.val}</div>
              <div className="mt-1 text-xs text-[#6B7F6F]">{u.label}</div>
            </div>
          ))}
        </section>

        {/* Story */}
        {invitation.story.enabled && (
          <section id="story" className="my-14 grid gap-6 md:grid-cols-2">
            {invitation.story.chapters.map((ch) => (
              <div key={ch.id} className="rounded-2xl border border-[#3B5241]/15 bg-white p-7">
                <span className="text-xs font-medium text-[#B56576]">{ch.year}</span>
                <h2 className="mt-1 font-fraunces text-2xl">{pickText(ch.title, activeLanguage)}</h2>
                <p className="mt-3 text-sm leading-relaxed text-[#435648]">{pickText(ch.body, activeLanguage)}</p>
              </div>
            ))}
          </section>
        )}

        {/* Events */}
        <section id="garden-events" className="my-14">
          <h2 className="font-fraunces text-3xl text-center">Weekend Gatherings</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {invitation.events.map((ev) => {
              const dt = formatEventDateTime(ev.dateTimeIso, invitation.timezone);
              return (
                <article key={ev.id} className="rounded-2xl border border-[#3B5241]/15 bg-white p-7">
                  <p className="text-xs font-medium text-[#B56576]">{dt.dateLabel} · {dt.timeLabel}</p>
                  <h3 className="mt-2 font-fraunces text-2xl">{pickText(ev.title, activeLanguage)}</h3>
                  <p className="mt-1 text-xs text-[#5C7361]">{ev.venueName}</p>
                  <p className="mt-3 text-sm leading-relaxed text-[#435648]">{pickText(ev.description, activeLanguage)}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Gallery */}
        {invitation.gallery.length > 0 && (
          <section id="gallery" className="my-14 grid gap-5 sm:grid-cols-2">
            {invitation.gallery.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="rounded-2xl border border-[#3B5241]/15 bg-white p-3 text-left"
              >
                <div className="aspect-[16/10] overflow-hidden rounded-xl">
                  <ImageWithFallback
                    src={item.url}
                    alt={pickText(item.caption, activeLanguage) || 'Garden photo'}
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="mt-2.5 px-1 font-fraunces italic text-sm text-[#435648]">
                  {pickText(item.caption, activeLanguage)}
                </p>
              </button>
            ))}
          </section>
        )}

        {/* Venue & RSVP */}
        <section id="rsvp" className="mt-14 grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#3B5241]/15 bg-white p-8">
            <h2 className="font-fraunces text-2xl">{pickText(invitation.venue.name, activeLanguage)}</h2>
            <p className="mt-2 text-sm text-[#5C7361]">{pickText(invitation.venue.address, activeLanguage)}</p>
            <p className="mt-4 text-sm leading-relaxed text-[#435648]">
              {pickText(invitation.venue.directions, activeLanguage)}
            </p>
            {safeMapUrl && (
              <a
                href={safeMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-[#3B5241] px-5 py-2 text-xs font-medium text-[#3B5241] hover:bg-[#3B5241] hover:text-white"
              >
                <span>Garden Directions</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {invitation.rsvpSettings.enabled && (
            <div className="rounded-2xl border border-[#3B5241]/15 bg-white p-8">
              <h2 className="font-fraunces text-2xl">Garden R.S.V.P.</h2>
              {rsvp.submitted ? (
                <div className="mt-5 rounded-xl bg-[#F4F7F2] p-5">
                  <div className="flex items-center gap-2 text-[#3B5241]">
                    <CheckCircle2 className="h-5 w-5" />
                    <span className="font-medium">Thank you, {rsvp.submitted.guestName}</span>
                  </div>
                  <button type="button" onClick={rsvp.resetForm} className="mt-3 text-xs underline">
                    Update reply
                  </button>
                </div>
              ) : (
                <form onSubmit={rsvp.handleSubmit} noValidate className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="gr-name" className="block text-xs font-medium">Guest Name *</label>
                    <input
                      id="gr-name"
                      value={rsvp.guestName}
                      onChange={(e) => rsvp.setGuestName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#3B5241]/25 px-3 py-2 text-sm"
                    />
                    {rsvp.errors.guestName && <p className="mt-1 text-xs text-rose-700">{rsvp.errors.guestName}</p>}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="gr-email" className="block text-xs font-medium">Email</label>
                      <input
                        id="gr-email"
                        type="email"
                        value={rsvp.email}
                        onChange={(e) => rsvp.setEmail(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#3B5241]/25 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="gr-phone" className="block text-xs font-medium">Phone</label>
                      <input
                        id="gr-phone"
                        value={rsvp.phone}
                        onChange={(e) => rsvp.setPhone(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#3B5241]/25 px-3 py-2 text-sm"
                      />
                      {rsvp.errors.phone && <p className="mt-1 text-xs text-rose-700">{rsvp.errors.phone}</p>}
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      aria-label="Attendance"
                      value={rsvp.attendance}
                      onChange={(e) => rsvp.setAttendance(e.target.value as 'attending' | 'declining' | 'pending')}
                      className="rounded-lg border border-[#3B5241]/25 px-3 py-2 text-sm"
                    >
                      <option value="attending">Joyfully Attending</option>
                      <option value="declining">Unable to Attend</option>
                    </select>
                    <input
                      aria-label="Guest count"
                      type="number"
                      min={1}
                      max={invitation.rsvpSettings.maxPartySize}
                      value={rsvp.guestCount}
                      onChange={(e) => rsvp.setGuestCount(Number(e.target.value))}
                      className="rounded-lg border border-[#3B5241]/25 px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={rsvp.submitting}
                    className="w-full rounded-full bg-[#3B5241] py-3 text-xs font-medium text-white hover:bg-[#2B3E30]"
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
          <p className="mt-2 text-sm text-[#5C7361]">{pickText(invitation.closing.signOff, activeLanguage)}</p>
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
