'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CalendarClock, CalendarPlus, ChevronLeft, FileText, Play } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { CountdownClock } from '@/components/common/CountdownClock';
import { ErrorState } from '@/components/common/ErrorState';
import { NoticeDialog } from '@/components/common/NoticeDialog';
import { PageLoading } from '@/components/common/LoadingState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { useCategoryTitles } from '@/hooks/useCategories';
import { useCountdown, useNow } from '@/hooks/useCountdown';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { DIFFICULTY_LABEL, TONE_TEXT, scoreTone } from '@/lib/constants';
import { toastError } from '@/lib/errors';
import { formatDateTime, formatScore, formatTime, tzLabel } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useCancelInterview, useInterview, useStartSession } from '@/hooks/useInterviews';

function Fact({ label, children }) {
  return (
    <div className="py-3.5 sm:grid sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium sm:mt-0">{children}</dd>
    </div>
  );
}

export default function InterviewDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { data: interview, isPending, error, refetch } = useInterview(id);
  const titles = useCategoryTitles();
  const cancel = useCancelInterview();
  const start = useStartSession();
  const [confirmOpen, setConfirmOpen] = useState(false);
  // 'early' → "too early" popup; { message } → the server refused to start (e.g. joining time just ended).
  const [blocked, setBlocked] = useState(null);
  const untilStart = useCountdown(interview?.scheduledAt);
  const untilClose = useCountdown(interview?.closesAt);

  // When the clock passes the slot time (or the 20-minute joining limit), ask the server again so the page
  // switches to "Start session" (or "cancelled") by itself. The server is always the one that decides.
  const now = useNow(1000);
  const passedOpen = interview ? now >= Date.parse(interview.opensAt) : false;
  const passedClose = interview ? now > Date.parse(interview.closesAt) : false;
  useEffect(() => {
    if (interview?.status === 'booked' && (passedOpen || passedClose)) refetch();
  }, [passedOpen, passedClose]); // eslint-disable-line react-hooks/exhaustive-deps

  const title = interview ? (titles[interview.category] ?? interview.category) : 'Session';
  useDocumentTitle(title);

  if (isPending) return <PageLoading />;
  if (error) return <ErrorState error={error} onRetry={refetch} title="We couldn't load this session" />;

  const onStart = () => {
    // Too early: do not even ask the server, just explain when the session can be joined.
    if (interview.joinState === 'early') return setBlocked('early');
    start.mutate(id, {
      onSuccess: () => router.push(`/interviews/${id}/session`),
      onError: (err) => {
        if (err.status === 409) {
          setBlocked({ message: err.message });
          refetch();
        } else {
          toastError(err);
        }
      },
    });
  };
  const onCancel = () =>
    cancel.mutate(id, {
      onSuccess: () => {
        setConfirmOpen(false);
        toast.success('Session cancelled. The slot is free again.');
      },
      onError: (err) => {
        setConfirmOpen(false);
        toastError(err);
      },
    });

  const { status } = interview;
  const score = interview.feedback?.overallScore;

  return (
    <>
      <Link href="/interviews" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden="true" /> My sessions
      </Link>

      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold leading-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{DIFFICULTY_LABEL[interview.difficulty]} level</p>
        </div>
        <StatusBadge status={status} className="mt-1.5" />
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <dl className="h-fit divide-y rounded-xl border bg-card px-5">
          <Fact label="When">
            {formatDateTime(interview.scheduledAt)} <span className="font-normal text-muted-foreground">{tzLabel()}</span>
          </Fact>
          <Fact label="Length">{interview.durationMinutes} minutes</Fact>
          <Fact label="Questions">Written by the AI when you start</Fact>
          <Fact label="Resume">
            {interview.resume ? (
              <span className="inline-flex items-center gap-1.5">
                <FileText className="size-4 text-muted-foreground" aria-hidden="true" /> {interview.resume.fileName}
              </span>
            ) : (
              <span className="font-normal text-muted-foreground">None attached</span>
            )}
          </Fact>
        </dl>

        <aside className="h-fit rounded-xl border bg-card p-5" aria-label="Session actions">
          {status === 'booked' && (
            <>
              <h2 className="font-display text-lg font-semibold">{interview.canStart ? 'Ready when you are' : 'Not open yet'}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {interview.canStart
                  ? `You will get a set of questions and ${interview.durationMinutes} minutes to answer them. Your answers save as you type.`
                  : `You can start this session at ${formatDateTime(interview.opensAt)} ${tzLabel()}.`}
              </p>
              {/* Demo accounts starting early (before the slot) see no deadline yet: the time alone would be misleading days ahead. */}
              {interview.canStart && untilClose > 0 && !(interview.earlyStart && untilStart > 0) && (
                <p className="mt-3 rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm">
                  Join before <span className="font-medium">{formatTime(interview.closesAt)}</span>, in{' '}
                  <CountdownClock to={interview.closesAt} label="Joining closes in" className="font-medium" />. After that the session is locked.
                </p>
              )}
              {!interview.canStart && untilStart > 0 && (
                <div className="mt-4">
                  <p className="mb-1.5 text-sm text-muted-foreground">Opens in</p>
                  <CountdownClock to={interview.scheduledAt} variant="segments" label="Session opens in" />
                </div>
              )}
              <Button className="mt-5 w-full" loading={start.isPending} onClick={onStart}>
                <Play /> {start.isPending ? 'Writing your questions' : 'Start session'}
              </Button>
              {!interview.earlyStart && (
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Joining is open from the slot time until {interview.joinMinutes ?? 20} minutes after it. Missed it? Book a new slot.
                </p>
              )}
              <Button variant="ghost" className="mt-2 w-full text-muted-foreground" onClick={() => setConfirmOpen(true)}>
                Cancel this booking
              </Button>
            </>
          )}

          {status === 'in_progress' && (
            <>
              <h2 className="font-display text-lg font-semibold">Session in progress</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">Your answers are saved. Pick up where you left off.</p>
              <Button className="mt-5 w-full" onClick={() => router.push(`/interviews/${id}/session`)}>
                <Play /> Resume session
              </Button>
            </>
          )}

          {status === 'completed' && (
            <>
              <h2 className="font-display text-lg font-semibold">Scorecard ready</h2>
              {score !== undefined && (
                <p className="mt-2">
                  <span className={cn('tabular font-display text-4xl font-semibold', TONE_TEXT[scoreTone(score)])}>{formatScore(score)}</span>
                  <span className="ml-1.5 text-sm text-muted-foreground">out of 10</span>
                </p>
              )}
              <Button asChild className="mt-5 w-full">
                <Link href={`/interviews/${id}/feedback`}>View scorecard</Link>
              </Button>
            </>
          )}

          {status === 'cancelled' && (
            <>
              <h2 className="font-display text-lg font-semibold">This booking was cancelled</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {interview.cancelReason === 'missed'
                  ? `It was not started by ${formatTime(interview.closesAt)}, ${interview.joinMinutes ?? 20} minutes after the slot began, so it was cancelled automatically. Book a new slot when you are ready.`
                  : 'Book another time whenever you are ready.'}
              </p>
              <Button asChild className="mt-5 w-full">
                <Link href={`/book?category=${interview.category}`}>
                  <CalendarPlus /> Book another time
                </Link>
              </Button>
            </>
          )}
        </aside>
      </div>

      <NoticeDialog
        open={blocked === 'early'}
        onOpenChange={(open) => !open && setBlocked(null)}
        tone="warning"
        title="You cannot start this session now"
        description={`This session is booked for a later time. You can only join it from the slot time until ${interview.joinMinutes ?? 20} minutes after it. If you do not join by then, the session is locked and you will need to book a new slot.`}
        actionLabel="OK, got it"
      >
        <div className="flex items-center gap-3 rounded-lg border bg-muted/40 px-4 py-3">
          <CalendarClock className="size-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-medium">
              {formatDateTime(interview.scheduledAt)} <span className="font-normal text-muted-foreground">{tzLabel()}</span>
            </p>
            <p className="text-muted-foreground">
              Join between {formatTime(interview.opensAt)} and {formatTime(interview.closesAt)}
              {untilStart > 0 && (
                <>
                  {' · opens in '}
                  <CountdownClock to={interview.scheduledAt} label="Session opens in" />
                </>
              )}
            </p>
          </div>
        </div>
      </NoticeDialog>

      <NoticeDialog
        open={Boolean(blocked?.message)}
        onOpenChange={(open) => !open && setBlocked(null)}
        tone="error"
        title="This session cannot be started"
        description={blocked?.message ?? ''}
        {...(/ended|no longer/i.test(blocked?.message ?? '')
          ? { actionLabel: 'Book a new slot', onAction: () => router.push(`/book?category=${interview.category}`), secondaryLabel: 'Close' }
          : { actionLabel: 'OK' })}
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Cancel this booking?"
        description={`Your ${formatDateTime(interview.scheduledAt)} slot will be released for someone else. You can book again at any time.`}
        confirmLabel="Cancel booking"
        destructive
        pending={cancel.isPending}
        onConfirm={onCancel}
      />
    </>
  );
}
