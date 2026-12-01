import Link from 'next/link'
import {
  ArrowUpRightIcon,
  ClockIcon,
  PlusIcon,
} from '@heroicons/react/24/outline'
import { Brand } from './brand'
import { WordmarkFooter } from './ui/wordmark-footer'
import { LiveComparingPlans } from './plans-catalogue'
import { MarketingPageMotion, MotionSection } from './ui/marketing-motion'
import { ScrollPlayVideo } from './ui/scroll-play-video'
import { TRIAL_DAYS } from '@/lib/config/plans'
import { SITE } from '@/lib/config/site'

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

export function WorkplaceTour() {
  return (
    <figure className="workplace-tour" id="tour">
      <figcaption>
        <time className="market-tag" dateTime="PT1M3S"><ClockIcon aria-hidden="true" /> 63 sec</time>
      </figcaption>
      <ScrollPlayVideo
        poster="/tour/workplace-tour.webp"
        src="/tour/workplace-tour.mp4"
        captions="/tour/workplace-tour.vtt"
        accessibleLabel="A shift with Nthawi"
        downloadLabel="Download the workplace tour"
        width={1280}
        height={720}
      />
      <details className="tour-transcript">
        <summary>Read the video transcript</summary>
        <p>
          Who will open the shop on time? Let’s walk through a shift with Nthawi, the attendance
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

export function PricingMarketing() {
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
        <MotionSection className="market-section" id="pricing">
          <p className="eyebrow">Subscriptions</p>
          <div className="pricing-heading">
            <h1>Pricing for your team.</h1>
            <ul className="pricing-tags" aria-label="Subscription terms">
              <li className="market-tag">{TRIAL_DAYS}-day trial</li>
              <li className="market-tag">Monthly billing</li>
            </ul>
          </div>
          <p>Find your team size, then select a plan to compare costs in Malawi kwacha.</p>
          <LiveComparingPlans />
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
          <MarketingQuestions />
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
                { label: 'How it works', href: '/#how' },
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

export function MarketingQuestions() {
  return (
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
  )
}
