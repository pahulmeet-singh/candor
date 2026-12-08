import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/store/sessionStore';
import { useUiStore } from '@/store/uiStore';
import { authApi } from '@/services/authService';
import { safeNext } from '@/lib/safeNext';

function useEnterApp() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  // Admins who chose "Admin" on the form go straight to the admin portal; everyone else returns where they were headed.
  return (user, chosenRole) => {
    queryClient.setQueryData(queryKeys.auth.me, user);
    const target = chosenRole === 'admin' && user.role === 'admin' ? '/admin' : safeNext(searchParams.get('from'));
    useUiStore.getState().setAfterLogin(target);
    router.replace(target);
  };
}

export function useLogin() {
  const enterApp = useEnterApp();
  return useMutation({ mutationFn: authApi.login, onSuccess: (user, variables) => enterApp(user, variables.role) });
}

export function useRegister() {
  const enterApp = useEnterApp();
  return useMutation({
    mutationFn: authApi.register,
    onSuccess: (user, variables) => {
      toast.success(`Welcome, ${user.name.split(' ')[0]}`);
      enterApp(user, variables.role);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      // "Not signed in" makes ProtectedRoute unmount every protected page. The previous user's cached data is
      // dropped afterwards, by PublicOnlyRoute, once nothing is mounted that could refetch it.
      queryClient.setQueryData(queryKeys.auth.me, null);
      useSessionStore.getState().reset();
      useUiStore.getState().setAfterLogin(null);
      router.replace('/login');
    },
  });
}

// Profile page: save name / email / target role. The answer is the updated user, so the cache is set directly
// and the sidebar (which reads useAuth) shows the new name at once.
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.updateProfile,
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.auth.me, user);
      toast.success('Profile updated');
    },
  });
}

export function useChangePassword() {
  return useMutation({ mutationFn: authApi.changePassword, onSuccess: () => toast.success('Password changed') });
}

// Profile picture: { action: 'preset', preset } | { action: 'upload', blob } | { action: 'remove' }.
// One mutation for the three, so the page shows a single "saving" state and the sidebar updates from the answer.
export function useUpdateAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, preset, blob }) =>
      action === 'preset' ? authApi.setPresetAvatar(preset) : action === 'upload' ? authApi.uploadAvatar(blob) : authApi.removeAvatar(),
    onSuccess: (user, { action }) => {
      queryClient.setQueryData(queryKeys.auth.me, user);
      toast.success(action === 'remove' ? 'Profile picture removed' : 'Profile picture updated');
    },
  });
}
