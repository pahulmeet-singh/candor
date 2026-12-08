import { afterEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { httpError, inProgress, upcoming } from '@/test/fakeApi';
import { renderApp } from '@/test/renderApp';

// Fix round 2: a failed payment never books and says "Payment failed"; sessions can only be joined from the slot
// time until 20 minutes after it.

afterEach(() => {
  delete window.Razorpay;
});

const inHours = (h) => new Date(Date.now() + h * 3_600_000).toISOString();
const paymentConfig = { enabled: true, amountPaise: 2000, feeRupees: 20, currency: 'INR', keyId: 'rzp_test_x' };
const order = { orderId: 'order_1', amount: 2000, currency: 'INR', keyId: 'rzp_test_x', prefill: {} };

async function payForFirstSlot(user) {
  const grid = await screen.findByRole('group', { name: 'Available times' });
  await user.click(within(grid).getAllByRole('button')[0]);
  const pay = await screen.findByRole('button', { name: 'Pay ₹20 & book' });
  await waitFor(() => expect(pay).toBeEnabled());
  await user.click(pay);
}

describe('failed payments', () => {
  it('shows "Payment failed" and books nothing when an attempt fails and Checkout is closed', async () => {
    window.Razorpay = class {
      constructor(options) {
        this.options = options;
        this.handlers = {};
      }
      on(event, fn) {
        this.handlers[event] = fn;
      }
      open() {
        this.handlers['payment.failed']({ error: { description: 'Your bank declined the payment' } });
        this.options.modal.ondismiss();
      }
    };
    const user = userEvent.setup();
    const { fake, router } = renderApp('/book?category=frontend', {
      handlers: { 'GET /payments/config': () => paymentConfig, 'POST /payments/order': () => order, 'POST /payments/failure': () => ({}) },
    });
    await payForFirstSlot(user);

    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: 'Payment failed' })).toBeInTheDocument();
    expect(within(dialog).getByText(/NOT booked/)).toBeInTheDocument();
    expect(within(dialog).getByText('Your bank declined the payment')).toBeInTheDocument();
    expect(fake.calls).toContain('POST /payments/failure');
    expect(fake.calls).not.toContain('POST /payments/verify');
    expect(router.state.location.pathname).toBe('/book');
  });

  it('shows "Payment failed" when the server finds the payment was not completed (402)', async () => {
    window.Razorpay = class {
      constructor(options) {
        this.options = options;
      }
      on() {}
      open() {
        this.options.handler({ razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' });
      }
    };
    const user = userEvent.setup();
    const { router } = renderApp('/book?category=frontend', {
      handlers: {
        'GET /payments/config': () => paymentConfig,
        'POST /payments/order': () => order,
        'POST /payments/verify': (config) => {
          throw httpError(402, 'Payment failed. Your slot was NOT booked.', config);
        },
      },
    });
    await payForFirstSlot(user);
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: 'Payment failed' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/book');
  });
});

describe('session join window', () => {
  it('warns with the real slot date and time when starting too early, without starting anything', async () => {
    const early = { ...upcoming, scheduledAt: inHours(20), opensAt: inHours(20), closesAt: inHours(20.34), canStart: false, joinState: 'early', joinMinutes: 20 };
    const user = userEvent.setup();
    const { fake } = renderApp('/interviews/i3', { handlers: { 'GET /interviews/i3': () => ({ interview: early }) } });

    await user.click(await screen.findByRole('button', { name: /Start session/ }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: 'You cannot start this session now' })).toBeInTheDocument();
    expect(within(dialog).getByText(/20 minutes after it/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Join between/)).toBeInTheDocument();
    expect(fake.calls).not.toContain('POST /interviews/i3/session');
  });

  it('starts normally inside the window', async () => {
    const open = { ...upcoming, scheduledAt: inHours(-0.1), opensAt: inHours(-0.1), closesAt: inHours(0.2), canStart: true, joinState: 'open', joinMinutes: 20 };
    const user = userEvent.setup();
    const { fake } = renderApp('/interviews/i3', {
      handlers: {
        'GET /interviews/i3': () => ({ interview: open }),
        'POST /interviews/i3/session': () => ({ interview: { ...inProgress, id: 'i3' } }),
        'GET /interviews/i3/session': () => ({ interview: { ...inProgress, id: 'i3' } }),
      },
    });
    expect(await screen.findByText(/After that the session is locked/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Start session/ }));
    await waitFor(() => expect(fake.calls).toContain('POST /interviews/i3/session'));
  });

  it('shows a session nobody started within 20 minutes as cancelled, and offers a new booking', async () => {
    const missed = { ...upcoming, status: 'cancelled', cancelReason: 'missed', scheduledAt: inHours(-2), opensAt: inHours(-2), closesAt: inHours(-1.66), canStart: false, joinState: 'closed', joinMinutes: 20 };
    renderApp('/interviews/i3', { handlers: { 'GET /interviews/i3': () => ({ interview: missed }) } });
    expect(await screen.findByRole('heading', { name: 'This booking was cancelled' })).toBeInTheDocument();
    expect(screen.getByText(/so it was cancelled automatically/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Book another time/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Start session/ })).not.toBeInTheDocument();
  });
});

describe('demo account early start', () => {
  it('can start a future booking before its slot', async () => {
    const early = { ...upcoming, scheduledAt: inHours(48), opensAt: inHours(48), closesAt: inHours(48.33), canStart: true, joinState: 'open', earlyStart: true, joinMinutes: 20 };
    renderApp('/interviews/i3', { handlers: { 'GET /interviews/i3': () => ({ interview: early }) } });
    expect(await screen.findByRole('heading', { name: 'Ready when you are' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Start session/ })).toBeEnabled();
    expect(screen.queryByText(/Join before/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Joining is open from the slot time/)).not.toBeInTheDocument();
  });
});
