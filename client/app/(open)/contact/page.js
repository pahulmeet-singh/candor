'use client';

import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { CircleCheck, Clock, CreditCard, Mail, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { FormError } from '@/components/common/FormError';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatDateTime, tzLabel } from '@/lib/format';
import { emailjsConfigured, sendContactEmail } from '@/services/emailService';
import { contactSchema, QUERY_LABEL, QUERY_TYPES } from '@/validation/contactSchemas';

function InfoCard({ icon: Icon, title, children }) {
  return (
    <div className="flex gap-3 rounded-xl border bg-card p-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 text-sm">
        <p className="font-medium">{title}</p>
        <div className="mt-0.5 leading-relaxed text-muted-foreground">{children}</div>
      </div>
    </div>
  );
}

export default function ContactPage() {
  useDocumentTitle('Contact us');
  const { user } = useAuth();
  const [sentTo, setSentTo] = useState(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '', queryType: 'general', paymentId: '', subject: '', message: '', website: '' },
  });
  const queryType = watch('queryType');

  const send = useMutation({
    mutationFn: (values) =>
      sendContactEmail({
        // These names are the {{variables}} you use in the EmailJS template (see SETUP_GUIDE.md).
        from_name: values.name,
        from_email: values.email,
        reply_to: values.email,
        query_type: QUERY_LABEL[values.queryType],
        payment_id: values.queryType === 'payment' && values.paymentId ? values.paymentId : 'Not given',
        subject: values.subject,
        message: values.message,
        account_email: user?.email ?? 'Not signed in',
        sent_at: `${formatDateTime(new Date().toISOString())} ${tzLabel()}`,
      }),
    onSuccess: (_result, values) => {
      setSentTo(values.email);
      toast.success('Message sent');
      reset({ name: user?.name ?? '', email: user?.email ?? '', queryType: 'general', paymentId: '', subject: '', message: '', website: '' });
    },
  });

  const onSubmit = (values) => {
    if (values.website) return; // a bot filled the hidden field: pretend nothing happened
    send.mutate(values);
  };

  return (
    <>
      <PageHeader title="Contact us" description="Questions about a session, a payment or the platform? Send us a message and we will reply by email." />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="rounded-xl border bg-card p-5 sm:p-6" aria-label="Contact form">
          {!emailjsConfigured && (
            <p role="status" className="mb-5 flex items-start gap-2 rounded-md border border-primary/30 bg-primary/10 px-3 py-2.5 text-sm">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              The contact form is not connected yet. Add VITE_EMAILJS_SERVICE_ID, VITE_EMAILJS_TEMPLATE_ID and VITE_EMAILJS_PUBLIC_KEY to client/.env and restart the web app.
            </p>
          )}

          {sentTo ? (
            <div className="flex flex-col items-start gap-3 py-6" role="status">
              <span className="flex size-11 items-center justify-center rounded-full bg-success/15 text-success">
                <CircleCheck className="size-5" aria-hidden="true" />
              </span>
              <h2 className="font-display text-xl font-semibold">Thanks, we got your message</h2>
              <p className="text-sm text-muted-foreground">We will reply to {sentTo}, usually within one working day.</p>
              <Button variant="outline" onClick={() => setSentTo(null)}>
                Send another message
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
              <FormError message={send.error?.message} />
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField id="contact-name" label="Your name" error={errors.name?.message}>
                  <Input autoComplete="name" {...register('name')} />
                </FormField>
                <FormField id="contact-email" label="Email" error={errors.email?.message} hint="We reply to this address.">
                  <Input type="email" autoComplete="email" {...register('email')} />
                </FormField>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <FormField id="contact-type" label="What is it about?" error={errors.queryType?.message}>
                  {(control_) => (
                    <Controller
                      name="queryType"
                      control={control}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger {...control_}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {QUERY_TYPES.map((q) => (
                              <SelectItem key={q.value} value={q.value}>
                                {q.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  )}
                </FormField>
                {queryType === 'payment' && (
                  <FormField id="contact-payment" label="Razorpay payment id" optional error={errors.paymentId?.message} hint="Starts with pay_. It is in your payment SMS or email.">
                    <Input placeholder="pay_XXXXXXXXXXXXXX" {...register('paymentId')} />
                  </FormField>
                )}
              </div>

              <FormField id="contact-subject" label="Subject" error={errors.subject?.message}>
                <Input {...register('subject')} />
              </FormField>
              <FormField id="contact-message" label="Message" error={errors.message?.message}>
                <Textarea rows={6} {...register('message')} />
              </FormField>

              {/* Honeypot: hidden from people and screen readers, but naive spam bots fill every field. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label htmlFor="contact-website">Website</label>
                <input id="contact-website" tabIndex={-1} autoComplete="off" {...register('website')} />
              </div>

              <Button type="submit" loading={send.isPending} disabled={!emailjsConfigured}>
                <Mail /> Send message
              </Button>
            </form>
          )}
        </section>

        <aside className="space-y-3" aria-label="Before you write">
          <InfoCard icon={CreditCard} title="Payment problems">
            Money deducted but no booking? Choose “Payment or refund” and add your Razorpay payment id so we can find it quickly.
          </InfoCard>
          <InfoCard icon={Clock} title="Reply time">
            We usually answer within one working day. For a session today, mention the slot time in your subject.
          </InfoCard>
          <InfoCard icon={Mail} title="Feedback welcome">
            Found a bug or have an idea for a new interview category? We read every message.
          </InfoCard>
        </aside>
      </div>
    </>
  );
}
