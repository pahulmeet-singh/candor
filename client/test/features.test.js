import { afterEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { adminUser, inProgress, slots } from '@/test/fakeApi';
import { renderApp } from '@/test/renderApp';

// Tests for the three additions: Razorpay booking, roles + admin portal, and the Contact us page.

afterEach(() => {
  delete window.Razorpay;
});

const paymentConfig = { enabled: true, amountPaise: 2000, feeRupees: 20, currency: 'INR', keyId: 'rzp_test_x' };

describe('roles on the sign-in page', () => {
  it('sends the chosen role and blocks non-admins from signing in as admin', async () => {
    const user = userEvent.setup();
    const { fake } = renderApp('/login', { signedIn: false });
    await user.click(await screen.findByRole('radio', { name: /Admin/ }));
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'Passw0rd1');
    await user.click(screen.getByRole('button', { name: 'Sign in as admin' }));
    expect(await screen.findByText(/does not have admin access/)).toBeInTheDocument();
    expect(fake.bodies['POST /auth/login'].role).toBe('admin');
  });

  it('takes an admin who picks "Admin" straight to the admin portal', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/login', { signedIn: false });
    await user.click(await screen.findByRole('radio', { name: /Admin/ }));
    await user.type(screen.getByLabelText('Email'), adminUser.email);
    await user.type(screen.getByLabelText('Password'), 'Passw0rd1');
    await user.click(screen.getByRole('button', { name: 'Sign in as admin' }));
    expect(await screen.findByRole('heading', { name: 'Admin overview' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin');
    expect(await screen.findByText('₹220')).toBeInTheDocument(); // revenue, converted from paise
  });

  it('asks for the admin access code when signing up as an admin', async () => {
    const user = userEvent.setup();
    const { fake } = renderApp('/register', { signedIn: false });
    await user.click(await screen.findByRole('radio', { name: /Admin/ }));
    await user.click(screen.getByRole('button', { name: 'Create admin account' }));
    expect(await screen.findByText('Enter the admin access code.')).toBeInTheDocument();
    expect(fake.calls).not.toContain('POST /auth/register');
  });
});

describe('admin portal guard', () => {
  it('sends a normal user away from /admin', async () => {
    const { router } = renderApp('/admin');
    expect(await screen.findByRole('heading', { name: 'Hello, Asha' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('shows the admin link in the sidebar only for admins', async () => {
    renderApp('/', { me: adminUser });
    expect(await screen.findByRole('link', { name: 'Admin portal' })).toBeInTheDocument();
  });
});

describe('paid booking with Razorpay', () => {
  it('creates an order, opens Checkout, verifies the payment and lands on the booking', async () => {
    let checkoutOptions;
    window.Razorpay = class {
      constructor(options) {
        checkoutOptions = options;
      }
      on() {}
      open() {
        checkoutOptions.handler({ razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' });
      }
    };
    const user = userEvent.setup();
    const { fake, router } = renderApp('/book?category=frontend', {
      handlers: {
        'GET /payments/config': () => paymentConfig,
        'POST /payments/order': () => ({ orderId: 'order_1', amount: 2000, currency: 'INR', keyId: 'rzp_test_x', prefill: { name: 'Asha', email: 'asha@example.com' } }),
        'POST /payments/verify': () => ({ interview: { ...inProgress, id: 'i9', status: 'booked' } }),
        'GET /interviews/i9': () => ({ interview: { ...inProgress, id: 'i9', status: 'booked', questions: [] } }),
      },
    });

    const summary = await screen.findByRole('complementary', { name: 'Booking summary' });
    const grid = await screen.findByRole('group', { name: 'Available times' });
    await user.click(within(grid).getAllByRole('button')[0]);
    const pay = await within(summary).findByRole('button', { name: 'Pay ₹20 & book' });
    await waitFor(() => expect(pay).toBeEnabled());
    await user.click(pay);

    await waitFor(() => expect(router.state.location.pathname).toBe('/interviews/i9'));
    expect(fake.calls).toContain('POST /payments/order');
    expect(fake.bodies['POST /payments/verify']).toEqual({ razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' });
    expect(fake.calls).not.toContain('POST /interviews'); // never books without paying
    expect(checkoutOptions).toMatchObject({ key: 'rzp_test_x', order_id: 'order_1', amount: 2000 });
  });

  it('closing Checkout books nothing', async () => {
    window.Razorpay = class {
      constructor(options) {
        this.options = options;
      }
      on() {}
      open() {
        this.options.modal.ondismiss();
      }
    };
    const user = userEvent.setup();
    const { fake, router } = renderApp('/book?category=frontend', {
      handlers: {
        'GET /payments/config': () => paymentConfig,
        'POST /payments/order': () => ({ orderId: 'order_2', amount: 2000, currency: 'INR', keyId: 'rzp_test_x', prefill: {} }),
      },
    });
    const grid = await screen.findByRole('group', { name: 'Available times' });
    await user.click(within(grid).getAllByRole('button')[0]);
    const pay = await screen.findByRole('button', { name: 'Pay ₹20 & book' });
    await waitFor(() => expect(pay).toBeEnabled());
    await user.click(pay);
    expect(await screen.findByText(/Payment cancelled/)).toBeInTheDocument();
    expect(fake.calls).not.toContain('POST /payments/verify');
    expect(router.state.location.pathname).toBe('/book');
  });

  it('shows slots closed by an admin as unavailable', async () => {
    const closed = { ...slots, days: [{ ...slots.days[0], slots: [{ ...slots.days[0].slots[0], status: 'blocked' }, ...slots.days[0].slots.slice(1)] }] };
    renderApp('/book', { handlers: { 'GET /slots': () => closed } });
    const grid = await screen.findByRole('group', { name: 'Available times' });
    const first = within(grid).getAllByRole('button')[0];
    expect(first).toBeDisabled();
    expect(within(first).getByText('Closed')).toBeInTheDocument();
  });
});

describe('contact us page', () => {
  it('is open to visitors who are not signed in', async () => {
    const { router } = renderApp('/contact', { signedIn: false });
    expect(await screen.findByRole('heading', { name: 'Contact us' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/contact');
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('pre-fills a signed-in student and asks for a payment id on payment queries', async () => {
    const user = userEvent.setup();
    renderApp('/contact');
    expect(await screen.findByLabelText('Your name')).toHaveValue('Asha Verma');
    expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com');
    expect(screen.queryByLabelText(/Razorpay payment id/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'What is it about?' }));
    await user.click(await screen.findByRole('option', { name: 'Payment or refund' }));
    expect(await screen.findByLabelText(/Razorpay payment id/)).toBeInTheDocument();
  });
});
