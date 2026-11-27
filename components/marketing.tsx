import Link from 'next/link'
import { ArrowRight, CalendarDays, Clock3, Landmark, MapPin } from 'lucide-react'
import { Brand } from './brand'
import { DEFAULT_PLANS, formatPlanPrice, formatPlanRange, TRIAL_DAYS } from '@/lib/config/plans'
import { SITE } from '@/lib/config/site'
import { DATA_SOURCE } from '@/lib/api/client'

export function Contact() {
  return (
    <p>
      {SITE.supportEmail && <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail} </a>}
      {SITE.supportPhone && <a href={`tel:${SITE.supportPhone}`}>{SITE.supportPhone}</a>}
      {!SITE.supportEmail &&
        !SITE.supportPhone &&
        'For account or attendance help, contact the owner or supervisor who invited you.'}
    </p>
  )
}

function WorkplaceTour() {
  return (
    <figure className="workplace-tour" id="tour">
      <div className="figure-label">
        <span>WorkSure on the shop floor</span>
        <span>01:03 · CC</span>
      </div>
      <video
        controls
        playsInline
        preload="none"
        poster="/tour/workplace-tour.webp"
        aria-labelledby="tour-title"
        width="1280"
        height="720"
      >
        <source src="/tour/workplace-tour.mp4" type="video/mp4" />
        <track kind="captions" src="/tour/workplace-tour.vtt" srcLang="en" label="English" />
        <a href="/tour/workplace-tour.mp4">Download the workplace tour</a>
      </video>
      <figcaption>
        <strong id="tour-title">A shift with WorkSure</strong>
        <span>
          Follow the team from the entrance to the shop floor. See how one attendance record helps a
          supervisor cover the counter and an owner plan the next shift.
        </span>
      </figcaption>
      <details className="tour-transcript">
        <summary>Read the video transcript</summary>
        <p>
          Who will open the shop on time? Let’s walk through a shift with WorkSure, the attendance
          app for Malawian workplaces.
        </p>
        <p>
          Here at the entrance, a shop assistant checks the schedule on her phone. Her shift starts
          at seven thirty.
        </p>
        <p>
          She scans the workplace code, or enters its PIN. Both check her phone’s location against
          the shop boundary. The app checks at clock time. It doesn’t follow her down the aisle.
        </p>
        <p>
          On the shop floor, the supervisor sees nine of eleven staff have checked in. One arrived
          late. Before the lunch rush, he can check who’s due and arrange cover for the counter.
        </p>
        <p>
          At closing time, Chikondi forgets to clock out. She proposes five oh five and explains she
          stayed to lock up. Her supervisor reviews the request. The original record stays visible.
        </p>
        <p>
          In the back office, the owner compares attendance by day. Repeated gaps on busy mornings?
          Move a shift earlier. That same report helps plan a second shop, with less guesswork about
          how many people it needs.
        </p>
      </details>
    </figure>
  )
}

export function Marketing({ pricingOnly = false }: { pricingOnly?: boolean }) {
  return (
    <div className="market">
      <header className="market-header">
        <Brand />
        <nav aria-label="Main">
          <Link href="/#how">How it works</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/#help">Help</Link>
        </nav>
        <Link className="btn outline" href="/sign-in">
          Sign in <ArrowRight size={15} />
        </Link>
      </header>
      <main id="content">
        {!pricingOnly && (
          <>
            <section className="hero">
              <div>
                <p className="eyebrow">
                  <span className="rule" /> Workforce attendance · Malawi
                </p>
                <h1>
                  Know who’s at work.
                  <br />
                  <em>Even when you’re not.</em>
                </h1>
                <p className="lead">
                  Verify arrivals, spot late shifts and keep a reliable record of hours. All your
                  team needs is a phone and a code at the door.
                </p>
                <div className="row">
                  <Link href="/register" className="btn primary">
                    Start your free trial <ArrowRight size={17} />
                  </Link>
                  <Link className="text-link" href={DATA_SOURCE === 'sample' ? '/preview' : '#how'}>
                    {DATA_SOURCE === 'sample' ? 'Explore the preview' : 'See how it works'} →
                  </Link>
                </div>
                <p className="caption">30-day trial · Plans in Malawi kwacha</p>
              </div>
              <WorkplaceTour />
            </section>
            <section className="market-section" id="how">
              <p className="eyebrow">01 / The daily routine</p>
              <h2>From the doorway to the day sheet.</h2>
              <div className="features">
                {[
                  [
                    MapPin,
                    'Set the boundary',
                    'Choose your workplace, mark its location and print a unique code for the entrance.',
                  ],
                  [
                    Clock3,
                    'Record a shift',
                    'Staff scan the code or enter a PIN. Both methods check the phone’s location at that moment.',
                  ],
                  [
                    CalendarDays,
                    'Review the day',
                    'Read arrivals against the schedule, follow up on missed check-outs and export the hours you need.',
                  ],
                ].map(([Icon, title, text], i) => {
                  const Symbol = Icon as typeof MapPin
                  return (
                    <article key={i}>
                      <Symbol />
                      <h3>{String(title)}</h3>
                      <p>{String(text)}</p>
                    </article>
                  )
                })}
              </div>
            </section>
            <section className="audience">
              <Landmark size={30} />
              <div>
                <h2>One shop or several sites.</h2>
                <p>
                  For shop owners, pharmacies, warehouses and service teams. Supervisors see their
                  assigned workplaces; employees carry their own shift history.
                </p>
              </div>
            </section>
          </>
        )}
        <section className="market-section" id="pricing">
          <p className="eyebrow">Plans / Monthly billing</p>
          {pricingOnly ? <h1>Pricing for your team.</h1> : <h2>Pricing for your team.</h2>}
          <p>Start with a {TRIAL_DAYS}-day trial. Choose a plan by employee count.</p>
          <div className="plans">
            {DEFAULT_PLANS.map((plan) => (
              <article key={plan.id}>
                <h3>{plan.name}</h3>
                <p>{formatPlanRange(plan)}</p>
                <strong>{formatPlanPrice(plan)}</strong>
              </article>
            ))}
          </div>
          <Link href="/register" className="text-link">
            Register your organisation →
          </Link>
        </section>
        <section className="market-section" id="help">
          <p className="eyebrow">Help desk</p>
          <h2>Before the first shift</h2>
          {[
            [
              'Does the PIN work away from the workplace?',
              'Both the PIN and QR code require a location reading. Browser GPS can be imprecise and cannot guarantee physical presence. WorkSure does not continuously track employees.',
            ],
            [
              'What if an employee cannot check in?',
              'Employees can request a correction with the date, proposed time and reason. A reviewer’s decision stays with the original record.',
            ],
            [
              'How are payments handled?',
              'For the pilot, submit a bank or mobile money payment reference. The subscription changes after a platform operator confirms it.',
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
          <h3>Contact and support</h3>
          <Contact />
        </section>
      </main>
      <footer>
        <Brand />
        <span>{SITE.tagline}</span>
      </footer>
    </div>
  )
}
