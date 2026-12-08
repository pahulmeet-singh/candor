import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { paymentsApi } from '@/services/paymentService';
import { openCheckout } from '@/services/razorpay';

// Is payment switched on, and how much is a slot? Rarely changes, so cache it for the whole visit.
// If the endpoint is missing (an older API), the booking page simply behaves as before (free booking).
export function usePaymentConfig() {
  return useQuery({ queryKey: queryKeys.payments.config, queryFn: paymentsApi.config, staleTime: Infinity, retry: false });
}

// One mutation for the whole paid-booking journey: order → Razorpay Checkout → server-side verification → booked.
export function usePayAndBook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (booking) => {
      const order = await paymentsApi.createOrder(booking);
      const result = await openCheckout(order, {
        onAttemptFailed: (reason) => paymentsApi.reportFailure(order.orderId, reason).catch(() => {}),
      });
      return paymentsApi.verify(result);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.interviews.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.slots });
    },
    onError: (error) => {
      if (error.status === 409 || error.status === 422) queryClient.invalidateQueries({ queryKey: queryKeys.slots });
    },
  });
}
