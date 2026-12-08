import { api } from '@/services/api';

// Razorpay flow: create an order on OUR server → pay in Razorpay Checkout → send the signed result back to OUR
// server, which verifies it and only then books the slot.
export const paymentsApi = {
  config: () => api.get('/payments/config').then((res) => res.data), // { enabled, amountPaise, feeRupees, currency, keyId }
  createOrder: (booking) => api.post('/payments/order', booking).then((res) => res.data), // { orderId, amount, currency, keyId, prefill }
  verify: (razorpayResponse) => api.post('/payments/verify', razorpayResponse, { timeout: 45_000 }).then((res) => res.data.interview),
  reportFailure: (orderId, reason) => api.post('/payments/failure', { razorpay_order_id: orderId, reason }),
};
