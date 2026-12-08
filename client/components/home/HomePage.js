'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { IntroFilm } from '@/components/home/IntroFilm';
import { Reveal } from '@/components/home/Reveal';
import { SessionStory } from '@/components/home/SessionStory';
import { Button } from '@/components/ui/button';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { getCategoryIcon } from '@/lib/categoryMeta';

// The public Home page: what visitors see at "/" before they sign in (signed-in users get their dashboard there
// instead, see ProtectedRoute). It explains the product and leads to Create account / Sign in.

const TOPICS = [
  { id: 'frontend', title: 'Frontend engineering', text: 'Components, rendering, state and browser fundamentals.' },
  { id: 'backend', title: 'Backend and APIs', text: 'REST, authentication, data modelling and failure handling.' },
  { id: 'system-design', title: 'System design', text: 'Turn a vague idea into components and defend the trade-offs.' },
  { id: 'dsa', title: 'Data structures and algorithms', text: 'Explain your approach, complexity and edge cases clearly.' },
  { id: 'cs-fundamentals', title: 'CS fundamentals', text: 'Operating systems, databases and networking, as campus rounds ask them.' },
  { id: 'behavioral', title: 'Behavioral and HR', text: 'Structure your stories and own your decisions.' },
];

const INCLUDED = ['Five questions written for your topic and level', 'A 45-minute timed session', 'A scored report with feedback on every answer'];

const MORE = [
  { title: 'See your progress', text: 'Your dashboard keeps every report and shows how your scores move from one attempt to the next.' },
  { title: 'Never lose an answer', text: 'Answers save as you type. Refresh the page or lose your connection and your work is still there.' },
  { title: 'Bring your resume', text: 'Upload your resume as a PDF and attach it to a session. Only you can open it.' },
];

const FAQ = [
  {
    q: 'What if I am late for my slot?',
    a: 'You can start a session from its slot time until 20 minutes after it. After that the booking is cancelled automatically and you book a new one.',
  },
  {
    q: 'What if my payment fails?',
    a: 'Nothing is booked, and you will see a message saying so. If money was deducted, your bank returns it automatically. Still stuck? Contact us with your payment id.',
  },
  {
    q: 'Who writes the questions and the scores?',
    a: 'An AI model (Google Gemini) writes questions for your topic and level, then scores each answer. The scores are for practice, not for hiring decisions.',
  },
  {
    q: 'Can I cancel a booking?',
    a: 'Yes, any time before the session starts, and the slot is freed for someone else. The slot fee is not refunded automatically.',
  },
];

function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5 sm:px-8">
        <Link href="/" aria-label="Mockroom home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex" aria-label="On this page">
          <a href="#how-it-works" className="hover:text-foreground">
            How it works
          </a>
          <a href="#topics" className="hover:text-foreground">
            Topics
          </a>
          <a href="#pricing" className="hover:text-foreground">
            Pricing
          </a>
          <Link href="/contact" className="hover:text-foreground">
            Contact
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/register">Create account</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

export default function HomePage() {
  useDocumentTitle('Practise interviews with AI feedback');

  // The header links jump to sections on this page; scroll there smoothly instead of jumping (Home page only).
  useEffect(() => {
    const html = document.documentElement;
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) html.style.scrollBehavior = 'smooth';
    return () => {
      html.style.scrollBehavior = '';
    };
  }, []);

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <Header />

      <main id="main">
        {/* Hero: the scroll-driven intro film ends with it on the laptop screen (on its own for reduced motion) */}
        <IntroFilm header={<Header />}>
          <section className="mx-auto max-w-6xl px-5 pb-16 pt-16 sm:px-8 sm:pt-24 lg:pb-24" aria-labelledby="hero-heading">
            <h1 id="hero-heading" className="max-w-4xl text-[clamp(2.75rem,7vw,5.75rem)] font-semibold leading-[0.98]">
              Practise the interview before it counts.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Book a 45-minute slot, answer five questions written for your role, and get a scorecard that shows exactly where the marks went.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/register">Create account</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
            <a href="#how-it-works" className="mt-16 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
              <ChevronDown className="size-4" aria-hidden="true" />
              Scroll to see a session
            </a>
          </section>
        </IntroFilm>

        <SessionStory />

        {/* Topics */}
        <section id="topics" className="scroll-mt-16 mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28" aria-labelledby="topics-heading">
          <Reveal>
            <h2 id="topics-heading" className="max-w-2xl text-3xl font-semibold leading-tight sm:text-4xl">
              Six topics, each at three levels
            </h2>
            <p className="mt-3 max-w-xl text-muted-foreground">Foundation, intermediate or advanced. The questions change with the level you pick.</p>
          </Reveal>
          <ul className="mt-10 grid gap-x-12 border-t sm:grid-cols-2">
            {TOPICS.map((topic, i) => {
              const Icon = getCategoryIcon(topic.id);
              return (
                <Reveal as="li" key={topic.id} delay={(i % 2) * 80} className="flex gap-4 border-b py-6">
                  <Icon className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <h3 className="text-xl font-semibold">{topic.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{topic.text}</p>
                  </div>
                </Reveal>
              );
            })}
          </ul>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-16 border-y bg-card/50" aria-labelledby="pricing-heading">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-20 lg:py-24">
            <Reveal>
              <h2 id="pricing-heading" className="sr-only">
                Pricing
              </h2>
              <p className="font-display text-[clamp(3rem,8vw,6rem)] font-semibold leading-none tracking-tight">Pay per slot.</p>
              <p className="mt-2 text-lg text-muted-foreground">Nothing to subscribe to.</p>
            </Reveal>
            <Reveal delay={120}>
              <ul className="space-y-3 text-lg">
                {INCLUDED.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-6 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Pay with UPI, card or net banking through Razorpay. A slot is booked only when the payment is confirmed.
              </p>
            </Reveal>
          </div>
        </section>

        {/* More */}
        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8 lg:py-28" aria-labelledby="more-heading">
          <h2 id="more-heading" className="sr-only">
            Also included
          </h2>
          <div className="grid gap-10 md:grid-cols-3">
            {MORE.map((item, i) => (
              <Reveal key={item.title} delay={i * 100}>
                <h3 className="text-xl font-semibold">{item.title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{item.text}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8 lg:pb-28" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="text-3xl font-semibold leading-tight sm:text-4xl">
            Questions students ask
          </h2>
          <div className="mt-8 max-w-3xl divide-y border-y">
            {FAQ.map((item) => (
              <details key={item.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="mt-3 leading-relaxed text-muted-foreground">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final call to action */}
        <section className="border-t" aria-labelledby="cta-heading">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-5 py-20 sm:px-8 lg:flex-row lg:items-end lg:justify-between">
            <h2 id="cta-heading" className="max-w-2xl text-4xl font-semibold leading-tight sm:text-5xl">
              Book your first practice slot.
            </h2>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/register">Create account</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Link href="/" aria-label="Mockroom home" className="self-start">
            <Logo className="text-foreground" />
          </Link>
          <p>Built by Team Thunderbolts for INT252. AI scores are for practice only.</p>
          <Link href="/contact" className="hover:text-foreground">
            Contact us
          </Link>
        </div>
      </footer>
    </div>
  );
}

// Also exported as `Component`, like every other page, in case it is ever given its own route.
