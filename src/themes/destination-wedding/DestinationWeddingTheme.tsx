import { useState } from 'react';
import { ArrowUpRight, CheckCircle2, Compass } from 'lucide-react';
import type { ThemeProps } from '../../types/invitation';
import { formatEventDateTime, padTwo } from '../../utils/countdown';
import { sanitizeExternalUrl } from '../../utils/validation';
import { AccessibleLightbox } from '../../components/shared/AccessibleLightbox';
import { AmbientMusicController } from '../../components/shared/AmbientMusicController';
import { pickText } from '../../components/shared/bilingual';
import { ImageWithFallback } from '../../components/shared/ImageWithFallback';
import { useCountdown } from '../../components/shared/useCountdown';
import { useRsvpForm } from '../../components/shared/useRsvpForm';

export function DestinationWeddingTheme({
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
    <div className="min-h-screen bg-[#F6F1E7] text-[#2C4A5E] font-sans-ui" data-theme="destination-wedding">
      {/* Travel Dispatch Top Bar */}
      <header className="border-b border-[#2C4A5E]/15 bg-[#F6F1E7]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4">
          <div className="flex min-w-0 items-center gap-2 text-xs font-mono-tabular uppercase tracking-widest text-[#C46D45]">
            <Compass className="h-4 w-4 shrink-0" />
            <span className="truncate">{invitation.venue.coordinatesLabel || 'DESTINATION DISPATCH'}</span>
          </div>
          <nav className="hidden md:flex gap-6 text-xs font-medium text-[#2C4A5E]/80 shrink-0">
            <a href="#weekend">Itinerary</a>
            <a href="#travel">Travel &amp; Stay</a>
            <a href="#gallery">Postcards</a>
            <a href="#rsvp">RSVP</a>
          </nav>
          <div className="shrink-0">
            <AmbientMusicController music={invitation.music} variant="light" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pb-20">
        {/* Destination Monograph Cover */}
        <section className="py-12 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-[0.48fr_0.52fr] lg:items-center">
            <div>
              <p className="font-mono-tabular text-xs tracking-[0.22em] uppercase text-[#C46D45]">
                {pickText(invitation.hero.dateDisplay, activeLanguage)}
              </p>
              {guestNameParam && (
                <p className="mt-3 text-sm font-medium text-[#2C4A5E]">
                  Boarding pass prepared for {guestNameParam}
                </p>
              )}
              <h1 className="mt-4 font-playfair text-4xl sm:text-6xl font-medium leading-[1.08] text-[#1D3240] text-balance">
                {pickText(invitation.couple.partner1, activeLanguage)}{' '}
                <span className="italic text-[#C46D45]">&amp;</span>{' '}
                {pickText(invitation.couple.partner2, activeLanguage)}
              </h1>
              <p className="mt-5 text-base leading-relaxed text-[#3F596A]">
                {pickText(invitation.hero.invitationWording, activeLanguage)}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="#rsvp"
                  className="rounded-md bg-[#2C4A5E] px-6 py-3 text-xs font-semibold tracking-wider uppercase text-[#F6F1E7] hover:bg-[#1E3545]"
                >
                  Confirm Travel &amp; RSVP
                </a>
                <a
                  href="#travel"
                  className="rounded-md border border-[#C46D45] px-5 py-3 text-xs font-semibold tracking-wider uppercase text-[#C46D45] hover:bg-[#C46D45]/10"
                >
                  Travel Guide
                </a>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#2C4A5E]/15 bg-white p-2.5 shadow-sm">
              <div className="aspect-[16/10] overflow-hidden rounded-lg">
                <ImageWithFallback
                  src={invitation.hero.heroImageUrl}
                  alt="Destination estate"
                  eager
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Departure Countdown */}
          <div className="mt-12 grid grid-cols-4 gap-3 rounded-xl bg-[#2C4A5E] p-6 text-center text-[#F6F1E7]">
            {[
              { label: 'Days to Departure', val: countdown.days },
              { label: 'Hours', val: padTwo(countdown.hours) },
              { label: 'Minutes', val: padTwo(countdown.minutes) },
              { label: 'Seconds', val: padTwo(countdown.seconds) },
            ].map((u) => (
              <div key={u.label}>
                <div className="font-mono-tabular text-2xl sm:text-3xl text-[#F6F1E7]">{u.val}</div>
                <div className="mt-1 text-[11px] uppercase tracking-wider text-[#F6F1E7]/70">{u.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Multi-Day Weekend Itinerary */}
        <section id="weekend" className="py-12">
          <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#C46D45]">Weekend Itinerary</p>
          <h2 className="mt-2 font-playfair text-3xl text-[#1D3240]">Three Days Together</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {invitation.events.map((ev, idx) => {
              const dt = formatEventDateTime(ev.dateTimeIso, invitation.timezone);
              return (
                <article key={ev.id} className="rounded-xl border border-[#2C4A5E]/15 bg-white p-6">
                  <div className="flex items-center justify-between border-b border-[#2C4A5E]/10 pb-3">
                    <span className="font-mono-tabular text-xs font-semibold text-[#C46D45]">DAY 0{idx + 1}</span>
                    <span className="text-xs text-[#2C4A5E]/70">{dt.weekdayLabel}</span>
                  </div>
                  <h3 className="mt-4 font-playfair text-2xl text-[#1D3240]">{pickText(ev.title, activeLanguage)}</h3>
                  <p className="mt-2 text-xs font-medium text-[#2C4A5E]">{dt.dateLabel} · {dt.timeLabel}</p>
                  <p className="mt-1 text-xs text-[#5B7586]">{ev.venueName}</p>
                  <p className="mt-4 text-sm leading-relaxed text-[#3F596A]">
                    {pickText(ev.description, activeLanguage)}
                  </p>
                  {ev.dressCode && (
                    <p className="mt-4 border-t border-[#2C4A5E]/10 pt-3 text-xs text-[#C46D45]">
                      Dress: {ev.dressCode}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* Gallery */}
        {invitation.gallery.length > 0 && (
          <section id="gallery" className="py-12">
            <h2 className="font-playfair text-3xl text-[#1D3240]">Postcards from the Estate</h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              {invitation.gallery.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="rounded-xl border border-[#2C4A5E]/15 bg-white p-2.5 text-left"
                >
                  <div className="aspect-[16/10] overflow-hidden rounded-lg">
                    <ImageWithFallback
                      src={item.url}
                      alt={pickText(item.caption, activeLanguage) || 'Destination photo'}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <p className="mt-2 px-1 text-xs text-[#3F596A]">{pickText(item.caption, activeLanguage)}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Travel Guide + RSVP */}
        <section id="travel" className="mt-10 grid gap-8 lg:grid-cols-2">
          <div className="rounded-xl border border-[#2C4A5E]/15 bg-white p-8">
            <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#C46D45]">Travel &amp; Logistics</p>
            <h2 className="mt-2 font-playfair text-2xl text-[#1D3240]">{pickText(invitation.venue.name, activeLanguage)}</h2>
            <p className="mt-2 text-sm font-medium text-[#2C4A5E]">{pickText(invitation.venue.address, activeLanguage)}</p>
            <p className="mt-4 text-sm leading-relaxed text-[#3F596A]">
              {pickText(invitation.venue.directions, activeLanguage)}
            </p>
            {safeMapUrl && (
              <a
                href={safeMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex items-center gap-1.5 rounded-md bg-[#C46D45] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#AE5D38]"
              >
                <span>Open Route Map</span>
                <ArrowUpRight className="h-4 w-4" />
              </a>
            )}
          </div>

          {invitation.rsvpSettings.enabled && (
            <div id="rsvp" className="rounded-xl border border-[#2C4A5E]/15 bg-white p-8">
              <h2 className="font-playfair text-2xl text-[#1D3240]">Traveler R.S.V.P.</h2>
              {rsvp.submitted ? (
                <div className="mt-5 rounded-lg bg-[#F6F1E7] p-5">
                  <div className="flex items-center gap-2 text-[#2C4A5E]">
                    <CheckCircle2 className="h-5 w-5 text-[#C46D45]" />
                    <span className="font-medium">Confirmed for {rsvp.submitted.guestName}</span>
                  </div>
                  <button type="button" onClick={rsvp.resetForm} className="mt-3 text-xs underline">
                    Submit another response
                  </button>
                </div>
              ) : (
                <form onSubmit={rsvp.handleSubmit} noValidate className="mt-5 space-y-4">
                  <input
                    aria-label="Full Name"
                    placeholder="Full Name *"
                    value={rsvp.guestName}
                    onChange={(e) => rsvp.setGuestName(e.target.value)}
                    className="w-full rounded-md border border-[#2C4A5E]/25 px-3.5 py-2.5 text-sm"
                  />
                  {rsvp.errors.guestName && <p className="text-xs text-[#C46D45]">{rsvp.errors.guestName}</p>}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      aria-label="Email"
                      placeholder="Email"
                      value={rsvp.email}
                      onChange={(e) => rsvp.setEmail(e.target.value)}
                      className="rounded-md border border-[#2C4A5E]/25 px-3.5 py-2.5 text-sm"
                    />
                    <input
                      aria-label="Phone"
                      placeholder="Phone"
                      value={rsvp.phone}
                      onChange={(e) => rsvp.setPhone(e.target.value)}
                      className="rounded-md border border-[#2C4A5E]/25 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  {rsvp.errors.phone && <p className="text-xs text-[#C46D45]">{rsvp.errors.phone}</p>}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      aria-label="Attendance"
                      value={rsvp.attendance}
                      onChange={(e) => rsvp.setAttendance(e.target.value as 'attending' | 'declining' | 'pending')}
                      className="rounded-md border border-[#2C4A5E]/25 px-3.5 py-2.5 text-sm"
                    >
                      <option value="attending">Joining the Weekend</option>
                      <option value="declining">Celebrating from Afar</option>
                    </select>
                    <input
                      aria-label="Party size"
                      type="number"
                      min={1}
                      max={invitation.rsvpSettings.maxPartySize}
                      value={rsvp.guestCount}
                      onChange={(e) => rsvp.setGuestCount(Number(e.target.value))}
                      className="rounded-md border border-[#2C4A5E]/25 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={rsvp.submitting}
                    className="w-full rounded-md bg-[#2C4A5E] py-3 text-xs font-semibold tracking-wider uppercase text-white"
                  >
                    {rsvp.submitting ? 'Saving...' : 'Confirm Attendance'}
                  </button>
                </form>
              )}
            </div>
          )}
        </section>

        <footer className="mt-16 border-t border-[#2C4A5E]/15 pt-8 text-center text-xs text-[#5B7586]">
          <p className="font-playfair text-xl text-[#1D3240]">{pickText(invitation.closing.title, activeLanguage)}</p>
          <p className="mt-2">{pickText(invitation.closing.signOff, activeLanguage)}</p>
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
