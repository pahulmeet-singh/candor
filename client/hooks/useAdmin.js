import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { adminApi } from '@/services/adminService';

export const useAdminStats = () => useQuery({ queryKey: queryKeys.admin.stats, queryFn: adminApi.stats });
export const useAdminSlots = () => useQuery({ queryKey: queryKeys.admin.slots, queryFn: adminApi.slots, refetchInterval: 30_000 });
export const useAdminInterviews = (filters = {}) =>
  useQuery({ queryKey: queryKeys.admin.interviews(filters), queryFn: () => adminApi.interviews(filters), placeholderData: keepPreviousData });
export const useAdminPayments = (filters = {}) =>
  useQuery({ queryKey: queryKeys.admin.payments(filters), queryFn: () => adminApi.payments(filters), placeholderData: keepPreviousData });
export const useAdminUsers = () => useQuery({ queryKey: queryKeys.admin.users, queryFn: adminApi.users });

// Any admin change can affect several admin views (stats, slots, bookings, payments) and the student slot grid,
// so each mutation refreshes the whole 'admin' prefix plus the public slots.
function useAdminMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.slots });
      queryClient.invalidateQueries({ queryKey: queryKeys.interviews.all });
    },
  });
}

export const useBlockSlots = () => useAdminMutation(adminApi.blockSlots);
export const useUnblockSlots = () => useAdminMutation(adminApi.unblockSlots);
export const useAdminCancelInterview = () => useAdminMutation(adminApi.cancelInterview);
export const useUpdatePayment = () => useAdminMutation(adminApi.updatePayment);
export const useUpdateUserRole = () => useAdminMutation(adminApi.updateUser);
