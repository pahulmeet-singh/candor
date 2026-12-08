import { api } from '@/services/api';

// skipAuthRedirect: a 401 from these calls is a normal answer ("not signed in", "wrong password"), not an expired session.
const quiet = { skipAuthRedirect: true };

export const authApi = {
  me: () => api.get('/auth/me', quiet).then((res) => res.data.user),
  login: (payload) => api.post('/auth/login', payload, quiet).then((res) => res.data.user),
  register: (payload) => api.post('/auth/register', payload, quiet).then((res) => res.data.user),
  logout: () => api.post('/auth/logout').then(() => null),
  updateProfile: (payload) => api.patch('/auth/me', payload).then((res) => res.data.user),
  changePassword: (payload) => api.put('/auth/password', payload).then(() => null),
  // Profile picture: each call answers with the updated user.
  setPresetAvatar: (preset) => api.put('/auth/me/avatar', { preset }).then((res) => res.data.user),
  uploadAvatar: (blob) => {
    const form = new FormData();
    form.append('file', blob, 'avatar.jpg');
    return api.post('/auth/me/avatar', form, { timeout: 60_000 }).then((res) => res.data.user);
  },
  removeAvatar: () => api.delete('/auth/me/avatar').then((res) => res.data.user),
};
