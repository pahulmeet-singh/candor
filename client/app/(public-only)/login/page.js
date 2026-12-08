'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { safeNext } from '@/lib/safeNext';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormError } from '@/components/common/FormError';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyFieldErrors } from '@/lib/errors';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { RoleToggle } from '@/components/auth/RoleToggle';
import { GOOGLE_ERRORS, GoogleButton } from '@/components/auth/GoogleButton';
import { useLogin } from '@/hooks/useAuthActions';
import { loginSchema } from '@/validation/authSchemas';

export default function LoginPage() {
  useDocumentTitle('Sign in');
  const login = useLogin();
  const searchParams = useSearchParams();
  // Set by the server when a Google attempt comes back unsuccessful (see GoogleButton.jsx).
  const googleError = GOOGLE_ERRORS[searchParams.get('error')] ?? null;

  // register() makes these inputs UNCONTROLLED: the browser owns the value and RHF reads it through a ref,
  // so typing never re-renders the form.
  const {
    register,
    control,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '', role: 'user' } });
  const isAdmin = watch('role') === 'admin';

  const onSubmit = (values) => login.mutate(values, { onError: (error) => applyFieldErrors(error, setError, ['email', 'password']) });
  const bannerError = login.error ? (Object.keys(login.error.fieldErrors).length ? null : login.error.message) : googleError;

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold">Welcome back</h1>
      <p className="mt-2 text-sm text-muted-foreground">Sign in to book a session or review your scorecards.</p>

      <div className="mt-8">
        <GoogleButton next={safeNext(searchParams.get('from'))} />
        <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
          <span className="h-px flex-1 bg-border" />
          or sign in with email
          <span className="h-px flex-1 bg-border" />
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <FormError message={bannerError} />
        <Controller name="role" control={control} render={({ field }) => <RoleToggle value={field.value} onChange={field.onChange} />} />
        <FormField id="email" label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" placeholder="you@college.edu" {...register('email')} />
        </FormField>
        <FormField id="password" label="Password" error={errors.password?.message}>
          <PasswordInput autoComplete="current-password" {...register('password')} />
        </FormField>
        <Button type="submit" className="w-full" loading={login.isPending}>
          {isAdmin ? 'Sign in as admin' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        New here?{' '}
        <Link href="/register" className="font-medium text-primary hover:underline">
          Create an account
        </Link>
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        Have a question?{' '}
        <Link href="/contact" className="font-medium text-primary hover:underline">
          Contact us
        </Link>
      </p>
    </div>
  );
}
