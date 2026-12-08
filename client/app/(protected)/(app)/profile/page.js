'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { FormError } from '@/components/common/FormError';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { ProfilePictureCard } from '@/components/profile/ProfilePictureCard';
import { UserAvatar } from '@/components/profile/UserAvatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { CalendarDays, Mail, ShieldCheck, Target } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useChangePassword, useUpdateProfile } from '@/hooks/useAuthActions';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useFeedbackStats } from '@/hooks/useFeedback';
import { useInterviews } from '@/hooks/useInterviews';
import { TONE_TEXT, scoreTone } from '@/lib/constants';
import { cn } from '@/lib/cn';
import { applyFieldErrors } from '@/lib/errors';
import { formatDate, formatScore } from '@/lib/format';
import { changePasswordSchema, profileSchema } from '@/validation/authSchemas';

const PROFILE_FIELDS = ['name', 'email', 'targetRole', 'currentPassword'];
const PASSWORD_FIELDS = ['currentPassword', 'newPassword'];

// A banner for errors the server did not tie to a field (network down, rate limit, ...).
const bannerOf = (error) => (error && !Object.keys(error.fieldErrors ?? {}).length ? error.message : null);

function DetailsForm({ user }) {
  const updateProfile = useUpdateProfile();
  const toValues = (u) => ({ name: u.name, email: u.email, targetRole: u.targetRole ?? '', currentPassword: '' });
  const {
    register,
    handleSubmit,
    setError,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(profileSchema), defaultValues: toValues(user) });

  // After a save the cached user changes: make the saved values the new "unchanged" state of the form.
  useEffect(() => reset(toValues(user)), [user, reset]);

  const emailChanged = watch('email').trim().toLowerCase() !== user.email.toLowerCase();

  const onSubmit = ({ currentPassword, ...values }) => {
    if (emailChanged && !currentPassword) {
      setError('currentPassword', { type: 'manual', message: 'Enter your current password to change your email.' });
      return;
    }
    updateProfile.mutate(emailChanged ? { ...values, currentPassword } : values, {
      onError: (error) => applyFieldErrors(error, setError, PROFILE_FIELDS),
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your details</CardTitle>
        <CardDescription>Your name appears on your sessions; the role you are preparing for helps tailor your questions.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          <FormError message={bannerOf(updateProfile.error)} />
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField id="name" label="Full name" error={errors.name?.message}>
              <Input autoComplete="name" {...register('name')} />
            </FormField>
            {user.hasPassword === false ? (
              <FormField id="email" label="Email" error={errors.email?.message} hint="From your Google account, which you sign in with.">
                <Input type="email" readOnly className="bg-muted/50" {...register('email')} />
              </FormField>
            ) : (
              <FormField id="email" label="Email" error={errors.email?.message} hint="You sign in with this email.">
                <Input type="email" autoComplete="email" {...register('email')} />
              </FormField>
            )}
          </div>
          {emailChanged && (
            <FormField id="profileCurrentPassword" label="Current password" error={errors.currentPassword?.message} hint="Needed to confirm it is you before the email changes.">
              <PasswordInput autoComplete="current-password" {...register('currentPassword')} />
            </FormField>
          )}
          <FormField id="targetRole" label="Role you are preparing for" optional error={errors.targetRole?.message}>
            <Input placeholder="e.g. Frontend developer" {...register('targetRole')} />
          </FormField>
          <div className="flex flex-wrap items-center gap-2 border-t pt-5">
            <Button type="submit" loading={updateProfile.isPending} disabled={!isDirty}>
              Save changes
            </Button>
            {isDirty && (
              <Button type="button" variant="ghost" onClick={() => reset(toValues(user))}>
                Discard
              </Button>
            )}
            {!isDirty && <span className="text-xs text-muted-foreground">Edit a field to save changes.</span>}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function PasswordForm() {
  const changePassword = useChangePassword();
  const empty = { currentPassword: '', newPassword: '', confirmPassword: '' };
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(changePasswordSchema), defaultValues: empty });

  const onSubmit = ({ confirmPassword: _confirm, ...payload }) =>
    changePassword.mutate(payload, {
      onSuccess: () => reset(empty),
      onError: (error) => applyFieldErrors(error, setError, PASSWORD_FIELDS),
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Change password</CardTitle>
        <CardDescription>You stay signed in on this device after changing it.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          <FormError message={bannerOf(changePassword.error)} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <FormField id="currentPassword" label="Current password" error={errors.currentPassword?.message} className="sm:col-span-2 lg:col-span-1">
              <PasswordInput autoComplete="current-password" {...register('currentPassword')} />
            </FormField>
            <FormField id="newPassword" label="New password" error={errors.newPassword?.message} hint="At least 8 characters, with a letter and a number.">
              <PasswordInput autoComplete="new-password" {...register('newPassword')} />
            </FormField>
            <FormField id="confirmPassword" label="Confirm new password" error={errors.confirmPassword?.message}>
              <PasswordInput autoComplete="new-password" {...register('confirmPassword')} />
            </FormField>
          </div>
          <div className="border-t pt-5">
            <Button type="submit" loading={changePassword.isPending}>
              Change password
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

// Accounts created with "Continue with Google" have no password: Google handles signing in.
function GoogleSignInCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>You sign in with your Google account, so there is no Mockroom password to change. Manage your password and security in your Google account.</CardDescription>
      </CardHeader>
    </Card>
  );
}

// One number in the banner's stats strip.
function Stat({ label, value, valueClassName }) {
  return (
    <div className="px-5 py-4 sm:px-6">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={cn('tabular mt-1 font-display text-2xl font-semibold leading-none', valueClassName)}>{value}</dd>
    </div>
  );
}

// The full-width banner: who you are at a glance, with a few numbers from your practice so far.
function ProfileBanner({ user }) {
  const { stats, isPending: statsPending } = useFeedbackStats();
  const upcoming = useInterviews({ status: 'upcoming' });
  const scored = statsPending ? '-' : stats.count;
  const avg = !statsPending && stats.count > 0 ? stats.average : null;

  return (
    <section aria-label="Your profile" className="overflow-hidden rounded-xl border bg-card">
      {/* Decorative cover: a soft wash of the brand colour with a dot grid */}
      <div
        aria-hidden="true"
        className="h-28 sm:h-32"
        style={{
          backgroundImage:
            'radial-gradient(hsl(var(--primary) / 0.22) 1px, transparent 1px), radial-gradient(ellipse at 12% 130%, hsl(var(--primary) / 0.5), transparent 60%), linear-gradient(100deg, hsl(var(--primary) / 0.14), hsl(var(--secondary)) 75%)',
          backgroundSize: '14px 14px, 100% 100%, 100% 100%',
        }}
      />
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4 px-5 pb-5 sm:px-6">
        <UserAvatar user={user} className="-mt-12 size-24 text-3xl ring-4 ring-card sm:-mt-14 sm:size-28" />
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="truncate font-display text-2xl font-semibold leading-tight sm:text-3xl">{user.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
            <Mail className="size-3.5 shrink-0" aria-hidden="true" />
            {user.email}
          </p>
        </div>
        <ul className="flex flex-wrap gap-2" aria-label="About you">
          {user.role === 'admin' && (
            <li>
              <Badge variant="primary">
                <ShieldCheck className="size-3.5" aria-hidden="true" /> Admin
              </Badge>
            </li>
          )}
          {user.targetRole && (
            <li>
              <Badge variant="outline">
                <Target className="size-3.5" aria-hidden="true" /> {user.targetRole}
              </Badge>
            </li>
          )}
          <li>
            <Badge variant="muted">
              <CalendarDays className="size-3.5" aria-hidden="true" /> Member since {formatDate(user.createdAt)}
            </Badge>
          </li>
        </ul>
      </div>
      <dl className="grid grid-cols-3 divide-x border-t">
        <Stat label="Sessions scored" value={scored} />
        <Stat label="Average score" value={avg === null ? '-' : formatScore(avg)} valueClassName={avg === null ? undefined : TONE_TEXT[scoreTone(avg)]} />
        <Stat label="Upcoming" value={upcoming.data ? upcoming.data.length : '-'} />
      </dl>
    </section>
  );
}

export default function ProfilePage() {
  useDocumentTitle('Profile');
  const { user } = useAuth(); // ProtectedRoute guarantees a signed-in user here

  return (
    <>
      <PageHeader title="Profile" description="Your picture, details and password. Change them whenever you like." />
      <div className="space-y-6">
        <ProfileBanner user={user} />
        {/* Picture and details side by side (equal height), password full width below; one column on small screens */}
        <div className="grid gap-6 lg:grid-cols-2">
          <ProfilePictureCard user={user} showPreview={false} />
          <DetailsForm user={user} />
        </div>
        {user.hasPassword === false ? <GoogleSignInCard /> : <PasswordForm />}
      </div>
    </>
  );
}
