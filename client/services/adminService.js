import { api } from '@/services/api';

// Every call here hits /api/admin/*, which the server guards with requireAuth + requireAdmin.
export const adminApi = {
  stats: () => api.get('/admin/stats').then((res) => res.data),
  slots: () => api.get('/admin/slots').then((res) => res.data),
  blockSlots: ({ slots, reason }) => api.post('/admin/slots/block', { slots, reason: reason || undefined }).then((res) => res.data),
  unblockSlots: (slots) => api.post('/admin/slots/unblock', { slots }).then((res) => res.data),
  interviews: (filters) => api.get('/admin/interviews', { params: filters }).then((res) => res.data.interviews),
  cancelInterview: (id) => api.patch(`/admin/interviews/${id}`, { status: 'cancelled' }).then((res) => res.data),
  payments: (filters) => api.get('/admin/payments', { params: filters }).then((res) => res.data.payments),
  updatePayment: ({ id, status, note }) => api.patch(`/admin/payments/${id}`, { status, note }).then((res) => res.data.payment),
  users: () => api.get('/admin/users').then((res) => res.data.users),
  updateUser: ({ id, role }) => api.patch(`/admin/users/${id}`, { role }).then((res) => res.data.user),
};
