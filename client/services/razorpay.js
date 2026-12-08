// Loads Razorpay's Checkout script once, on first use (it is not needed anywhere else in the app).
const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let loading = null;

export function loadRazorpay() {
  if (typeof window !== 'undefined' && window.Razorpay) return Promise.resolve(window.Razorpay);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Razorpay did not load.')));
    script.onerror = () => {
      loading = null; // allow a retry
      script.remove();
      reject(new Error('Could not load Razorpay checkout. Check your internet connection or turn off ad-blockers, then try again.'));
    };
    document.body.appendChild(script);
  });
  return loading;
}

// Razorpay said the payment failed (wrong UPI PIN, declined card, bank error, ...) and the student closed Checkout,
// or our server found the payment was not completed. Nothing is booked in either case.
export class PaymentFailedError extends Error {
  constructor(reason) {
    super('Payment failed. Your slot was not booked.');
    this.name = 'PaymentFailedError';
    this.paymentFailed = true;
    this.reason = reason ?? null;
  }
}

export class PaymentCancelledError extends Error {
  constructor() {
    super('Payment cancelled. The slot has not been booked.');
    this.name = 'PaymentCancelledError';
    this.cancelled = true;
  }
}

// Opens Checkout for an order and resolves with { razorpay_order_id, razorpay_payment_id, razorpay_signature }.
// A failed attempt keeps Checkout open so the student can retry with another method. Closing it rejects with
// PaymentFailedError if an attempt failed, or PaymentCancelledError if they simply closed it.
export async function openCheckout(order, { onAttemptFailed } = {}) {
  const Razorpay = await loadRazorpay();
  let lastFailure = null;
  return new Promise((resolve, reject) => {
    const checkout = new Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: 'Mockroom',
      description: 'AI mock interview slot',
      prefill: order.prefill,
      theme: { color: '#F9C13E' },
      handler: resolve,
      modal: {
        ondismiss: () => reject(lastFailure ? new PaymentFailedError(lastFailure) : new PaymentCancelledError()),
        confirm_close: true,
      },
    });
    checkout.on('payment.failed', (response) => {
      lastFailure = response.error?.description ?? 'Payment failed';
      onAttemptFailed?.(lastFailure);
    });
    checkout.open();
  });
}
