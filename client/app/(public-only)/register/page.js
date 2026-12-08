'use client';

import Link from 'next/link';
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
import { useRegister } from '@/hooks/useAuthActions';
import { registerSchema } from '@/validation/authSchemas';

const FIELDS = ['name', 'email', 'targetRole', 'password', 'adminCode'];

export default function RegisterPage() {
  useDocumentTitle('Create account');
  const registerUser = useRegister();
  const {
    register,
    control,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', targetRole: '', password: '', confirmPassword: '', role: 'user', adminCode: '' },
  });
  const isAdmin = watch('role') === 'admin';

  // The admin code is only sent when "Admin" is chosen; the server checks it against ADMIN_SIGNUP_CODE.
  const onSubmit = ({ confirmPassword: _confirm, adminCode, ...payload }) =>
    registerUser.mutate(payload.role === 'admin' ? { ...payload, adminCode } : payload, { onError: (error) => applyFieldErrors(error, setError, FIELDS) });
  const bannerError = registerUser.error && !Object.keys(registerUser.error.fieldErrors).length ? registerUser.error.message : null;

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold">Create your account</h1>
      <p className="mt-2 text-sm text-muted-foreground">It takes a minute. Your first practice session is a few clicks away.</p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5">
        <FormError message={bannerError} />
        <Controller name="role" control={control} render={({ field }) => <RoleToggle legend="Account type" value={field.value} onChange={field.onChange} />} />
        {isAdmin && (
          <FormField id="adminCode" label="Admin access code" error={errors.adminCode?.message} hint="Ask the project owner for this code. It is set as ADMIN_SIGNUP_CODE on the server.">
            <PasswordInput autoComplete="off" {...register('adminCode')} />
          </FormField>
        )}
        <FormField id="name" label="Full name" error={errors.name?.message}>
          <Input autoComplete="name" {...register('name')} />
        </FormField>
        <FormField id="email" label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...register('email')} />
        </FormField>
        <FormField id="targetRole" label="Role you are preparing for" optional error={errors.targetRole?.message}>
          <Input placeholder="e.g. Frontend developer" {...register('targetRole')} />
        </FormField>
        <FormField id="password" label="Password" error={errors.password?.message} hint="At least 8 characters, with a letter and a number.">
          <PasswordInput autoComplete="new-password" {...register('password')} />
        </FormField>
        <FormField id="confirmPassword" label="Confirm password" error={errors.confirmPassword?.message}>
          <PasswordInput autoComplete="new-password" {...register('confirmPassword')} />
        </FormField>
        <Button type="submit" className="w-full" loading={registerUser.isPending}>
          {isAdmin ? 'Create admin account' : 'Create account'}
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
