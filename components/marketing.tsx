import Link from 'next/link'
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CalendarDaysIcon,
  ClockIcon,
  MapPinIcon,
  PlusIcon,
} from '@heroicons/react/24/outline'
import { Brand } from './brand'
import { WordmarkFooter } from './ui/wordmark-footer'
import { ComparingRadioCards } from './ui/comparing-radio-cards'
import { AnimatedHeroWord, MarketingPageMotion, MotionSection, ScrollAnimatedVideo } from './ui/marketing-motion'
import { DEFAULT_PLANS, TRIAL_DAYS } from '@/lib/config/plans'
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
    <ScrollAnimatedVideo className="workplace-tour-scroll">
      <figure className="workplace-tour" id="tour">
        <video
          controls
          playsInline
          preload="metadata"
          poster="/tour/workplace-tour.webp"
          aria-label="Nthawi workplace attendance tour"
          width="1280"
          height="720"
        >
          <source src="/tour/workplace-tour.mp4" type="video/mp4" />
          <track kind="captions" src="/tour/workplace-tour.vtt" srcLang="en" label="English" />
          <a href="/tour/workplace-tour.mp4">Download the workplace tour</a>
        </video>
      </figure>
    </ScrollAnimatedVideo>
  )
}

export function Marketing({ pricingOnly = false }: { pricingOnly?: boolean }) {
  return (
    <MarketingPageMotion>
      <div className="market">
        <header className="market-header">
          <Brand />
          <nav aria-label="Main">
            <Link href="/#how">How it works</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/#help">Help</Link>
          </nav>
          <div className="market-header-actions">
            <Link
              className="market-contact-us"
              href={SITE.supportEmail ? `mailto:${SITE.supportEmail}` : SITE.supportPhone ? `tel:${SITE.supportPhone}` : '#help'}
            >
              Contact us
            </Link>
            <Link className="market-sign-in" href="/sign-in">Sign in</Link>
            <Link className="btn market-download" href="/employee/home">
              Get the app <span><ArrowUpRightIcon className="size-[18px]" strokeWidth={2.5} aria-hidden="true" /></span>
            </Link>
          </div>
        </header>
        <main id="content">
        {!pricingOnly && (
          <>
            <MotionSection className="hero">
              <div className="hero-copy">
                <h1>
                  Know who's at work.
                  <br />
                  <em><AnimatedHeroWord /></em>
                </h1>
                <div className="row">
                  <Link href="/register" className="btn primary">
                    Start your free trial <ArrowRightIcon className="size-[17px]" aria-hidden="true" />
                  </Link>
                  <Link className="btn explore-preview" href={DATA_SOURCE === 'sample' ? '/preview' : '#how'}>
                    Explore <ArrowUpRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
              <WorkplaceTour />
            </MotionSection>
            <MotionSection className="market-section" id="how">
              <p className="eyebrow">01 / The daily routine</p>
              <h2>From the doorway to the day sheet.</h2>
              <div className="features">
                {[
                  [
                    MapPinIcon,
                    'Set the boundary',
                    'Choose your workplace, mark its location and print a unique code for the entrance.',
                  ],
                  [
                    ClockIcon,
                    'Record a shift',
                    'Staff scan the code or enter a PIN. Both methods check the phone’s location at that moment.',
                  ],
                  [
                    CalendarDaysIcon,
                    'Review the day',
                    'Read arrivals against the schedule, follow up on missed check-outs and export the hours you need.',
                  ],
                ].map(([Icon, title, text], i) => {
                  const Symbol = Icon as typeof MapPinIcon
                  return (
                    <article key={i}>
                      <Symbol />
                      <h3>{String(title)}</h3>
                      <p>{String(text)}</p>
                    </article>
                  )
                })}
              </div>
            </MotionSection>
          </>
        )}
        <MotionSection className="market-section" id="pricing">
          <p className="eyebrow">Plans / Monthly billing</p>
          {pricingOnly ? <h1>Pricing for your team.</h1> : <h2>Pricing for your team.</h2>}
          <p>Start with a {TRIAL_DAYS}-day trial. Choose a plan by employee count.</p>
          <ComparingRadioCards plans={DEFAULT_PLANS} />
        </MotionSection>
        <MotionSection className="market-section faq-section" id="help">
          <div className="faq-intro">
            <h2>
              Fair questions.<br />
              <span>Clear answers.</span>
            </h2>
            <a
              className="faq-contact-link"
              href={SITE.supportEmail ? `mailto:${SITE.supportEmail}` : SITE.supportPhone ? `tel:${SITE.supportPhone}` : '/sign-in'}
            >
              Ask us something else <ArrowUpRightIcon className="size-5" aria-hidden="true" />
            </a>
          </div>
          <div className="faq-list">
            {[
              [
                'How much should we budget?',
                'Plans are priced by team size in Malawi kwacha. Start with a free trial, then choose the monthly plan that fits your staff count. See the current options in Pricing.',
              ],
              [
                'Do we need special attendance hardware?',
                'No. Your team can clock in with a phone by scanning the workplace QR code or entering its PIN. Both methods check location at the time of the clock action.',
              ],
              [
                'Does Nthawi track staff all day?',
                'No. Location is checked when someone clocks in or out. Nthawi does not continuously track employees throughout their shift.',
              ],
              [
                'What happens after a missed clock-out?',
                'The employee can request a correction with the proposed time and reason. A supervisor reviews it, and the original attendance record remains visible.',
              ],
              [
                'Can we manage more than one workplace?',
                'Yes. Owners can manage multiple workplaces, while supervisors see the sites assigned to them. Attendance records stay organised by workplace.',
              ],
            ].map(([question, answer]) => (
              <details key={question}>
                <summary>
                  <span>{question}</span>
                  <PlusIcon className="faq-plus size-6" aria-hidden="true" />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </MotionSection>
        </main>
        <WordmarkFooter
          name={SITE.name}
          year={new Date().getFullYear()}
          description={SITE.description}
          email={SITE.supportEmail}
          columns={[
            {
              title: 'Explore',
              links: [
                { label: 'How it works', href: '#how' },
                { label: 'Pricing', href: '#pricing' },
                { label: 'Help and support', href: '#help' },
              ],
            },
            {
              title: 'Get started',
              links: [
                { label: 'Start a free trial', href: '/register' },
                { label: 'Sign in', href: '/sign-in' },
              ],
            },
          ]}
        />
      </div>
    </MarketingPageMotion>
  )
}
