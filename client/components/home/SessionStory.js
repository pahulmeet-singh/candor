'use client';

import { useRef } from 'react';
import { CircleCheck, Clock } from 'lucide-react';
import { RubricRow } from '@/components/common/RubricRow';
import { ScoreRing } from '@/components/common/ScoreRing';
import { useScrollProgress } from '@/hooks/useScrollProgress';
import { getCategoryIcon } from '@/lib/categoryMeta';
import { cn } from '@/lib/cn';

// The Home page's one big moment: a section that stays pinned to the screen while you scroll through it.
// Scroll progress (0 → 1) picks which of the four steps is showing, and how far into that step we are
// (0 → 1 again), which drives the small animations inside each step: a topic gets picked, a slot gets booked,
// an answer types itself, the scorecard fills in. Nothing plays on its own: it moves only when you scroll.

const STEPS = [
  { title: 'Choose a topic', text: 'Six interview tracks, from frontend to behavioural rounds.' },
  { title: 'Book a slot', text: 'Pick a time that suits you and pay with UPI, card or net banking.' },
  { title: 'Answer five questions', text: 'Written for your role and level. Your answers save as you type.' },
  { title: 'Read your scorecard', text: 'Five criteria, scored out of ten, with feedback on every answer.' },
];

const TOPICS = [
  { id: 'frontend', title: 'Frontend engineering' },
  { id: 'backend', title: 'Backend and APIs' },
  { id: 'system-design', title: 'System design' },
  { id: 'dsa', title: 'Data structures and algorithms' },
  { id: 'cs-fundamentals', title: 'CS fundamentals' },
  { id: 'behavioral', title: 'Behavioral and HR' },
];

const DAYS = [
  { day: 'Mon', date: 8 },
  { day: 'Tue', date: 9 },
  { day: 'Wed', date: 10 },
  { day: 'Thu', date: 11 },
];
const TIMES = ['10:00', '11:00', '12:00', '14:00', '15:00', '16:00'];
const TAKEN = new Set(['12:00', '15:00']);

const QUESTION = 'Your React page re-renders far more often than it should. How would you find out why, and fix it?';
const ANSWER =
  'First I would open the React Profiler and record the slow interaction, to see which components render and why. ' +
  'Often a parent passes a new object or function on every render, so I would memoise it with useMemo or useCallback ' +
  'and wrap the child in React.memo. Then I would profile again to check it actually helped.';

const SCORES = [
  { label: 'Technical accuracy', value: 7.8 },
  { label: 'Depth', value: 6.9 },
  { label: 'Problem solving', value: 7.2 },
  { label: 'Communication', value: 8.1 },
  { label: 'Structure', value: 7.0 },
];

const ease = (t) => 1 - (1 - t) ** 3; // fast start, gentle finish

function Stage({ active, children, label }) {
  return (
    <div
      aria-hidden={!active}
      aria-label={label}
      className={cn(
        'absolute inset-0 p-5 transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none sm:p-7',
        active ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
      )}
    >
      {children}
    </div>
  );
}

function TopicStage({ t }) {
  const picked = t > 0.35;
  return (
    <div className="flex h-full flex-col">
      <p className="text-sm text-muted-foreground">What do you want to practise?</p>
      <ul className="mt-4 grid flex-1 content-start gap-2 sm:grid-cols-2">
        {TOPICS.map((topic, i) => {
          const Icon = getCategoryIcon(topic.id);
          const selected = picked && i === 0;
          return (
            <li
              key={topic.id}
              className={cn(
                'flex items-center gap-3 rounded-lg border px-3 py-3 text-sm transition-colors duration-300',
                selected ? 'border-primary bg-primary/10' : 'bg-background/40',
              )}
            >
              <Icon className={cn('size-4 shrink-0', selected ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{topic.title}</span>
              {selected && <CircleCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BookStage({ t }) {
  const chosen = t > 0.3;
  const paid = t > 0.72;
  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-2">
        {DAYS.map((d, i) => (
          <div
            key={d.date}
            className={cn('flex w-16 flex-col items-center rounded-lg border py-2', i === 0 ? 'border-primary bg-primary/10' : 'bg-background/40')}
          >
            <span className="text-xs text-muted-foreground">{d.day}</span>
            <span className="tabular font-display text-xl font-semibold">{d.date}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {TIMES.map((time) => {
          const taken = TAKEN.has(time);
          const selected = chosen && time === '11:00';
          return (
            <div
              key={time}
              className={cn(
                'tabular rounded-lg border px-3 py-2.5 text-sm transition-colors duration-300',
                taken && 'border-dashed text-muted-foreground/60',
                selected && 'border-primary bg-primary text-primary-foreground',
              )}
            >
              {time}
              {taken && <span className="ml-1.5 text-[11px]">Taken</span>}
            </div>
          );
        })}
      </div>
      <div className="mt-auto">
        {paid ? (
          <p className="flex items-center gap-2 rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-sm">
            <CircleCheck className="size-4 text-success" aria-hidden="true" />
            Paid. Booked for Mon 8 Dec, 11:00 am
          </p>
        ) : (
          <div
            className={cn(
              'rounded-lg px-4 py-3 text-center text-sm font-medium transition-colors duration-300',
              chosen ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
            )}
          >
            Pay &amp; book
          </div>
        )}
      </div>
    </div>
  );
}

function AnswerStage({ t }) {
  const typed = ANSWER.slice(0, Math.round(ANSWER.length * Math.min(1, t * 1.15)));
  const seconds = 45 * 60 - 7 * 60 - Math.round(t * 240); // the clock runs down as you scroll
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">Question 2 of 5</span>
        <span className="tabular flex items-center gap-1.5 font-medium">
          <Clock className="size-4 text-primary" aria-hidden="true" />
          {clock}
        </span>
      </div>
      <p className="mt-3 font-display text-lg font-semibold leading-snug sm:text-xl">{QUESTION}</p>
      <div className="mt-4 flex-1 overflow-hidden rounded-lg border bg-background/50 p-4 text-sm leading-relaxed">
        {typed}
        <span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse bg-primary motion-reduce:animate-none" aria-hidden="true" />
      </div>
      <p className="mt-2 text-right text-xs text-muted-foreground">{t > 0.9 ? 'Saved' : 'Saving as you type'}</p>
    </div>
  );
}

function ScoreStage({ t }) {
  const k = ease(Math.min(1, t * 1.3));
  const overall = SCORES.reduce((sum, s) => sum + s.value, 0) / SCORES.length;
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-5">
        <ScoreRing value={Math.round(overall * k * 10) / 10} size={96} stroke={8} caption="of 10" />
        <div>
          <p className="font-display text-lg font-semibold leading-tight">Frontend engineering</p>
          <p className="mt-1 text-sm text-muted-foreground">Intermediate, 5 questions</p>
        </div>
      </div>
      <div className="mt-3 divide-y divide-border/60">
        {SCORES.map((s, i) => (
          <RubricRow key={s.label} label={s.label} value={Math.round(s.value * k * 10) / 10} index={i} className="grid-cols-[8.5rem_1fr_2.5rem] py-2" />
        ))}
      </div>
    </div>
  );
}

const STAGES = [TopicStage, BookStage, AnswerStage, ScoreStage];

export function SessionStory() {
  const sectionRef = useRef(null);
  const progress = useScrollProgress(sectionRef);

  const position = progress * STEPS.length; // 0 … 4
  const active = Math.min(STEPS.length - 1, Math.floor(position));
  const within = Math.min(1, position - active); // how far into the active step (0 … 1)

  return (
    // Tall outer section = the scroll distance; the inner box sticks to the screen while you scroll through it.
    <section id="how-it-works" ref={sectionRef} aria-labelledby="how-heading" style={{ height: `${STEPS.length * 85 + 100}vh` }} className="relative scroll-mt-16">
      <div className="sticky top-16 flex h-[calc(100vh-4rem)] items-center">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-5 sm:px-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <h2 id="how-heading" className="text-3xl font-semibold leading-tight sm:text-4xl">
              One session, start to finish
            </h2>
            <ol className="mt-6 space-y-1 sm:mt-8">
              {STEPS.map((step, i) => {
                const fill = i < active ? 1 : i === active ? within : 0;
                return (
                  <li key={step.title} className={cn('grid grid-cols-[2rem_1fr] gap-x-3 transition-opacity duration-300', i === active ? 'opacity-100' : 'opacity-40', i !== active && 'max-lg:hidden')}>
                    <span
                      className={cn(
                        'tabular mt-0.5 flex size-7 items-center justify-center rounded-full border text-sm font-medium transition-colors duration-300',
                        i <= active ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {i + 1}
                    </span>
                    <div className="pb-4">
                      <h3 className="text-lg font-semibold sm:text-xl">{step.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground sm:text-base">{step.text}</p>
                      {/* A thin bar that fills as you scroll through this step */}
                      <div className="mt-3 h-0.5 w-full max-w-xs overflow-hidden rounded-full bg-muted" aria-hidden="true">
                        <div className="h-full origin-left bg-primary" style={{ transform: `scaleX(${fill})` }} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="relative h-[22rem] overflow-hidden rounded-2xl border bg-card shadow-2xl shadow-black/30 sm:h-[25rem]">
            {STAGES.map((StageBody, i) => (
              <Stage key={STEPS[i].title} active={i === active} label={STEPS[i].title}>
                <StageBody t={i === active ? within : i < active ? 1 : 0} />
              </Stage>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
