import { useRouter } from 'vue-router';
import { useConfirm, useToast } from '@shared-ui';
import { useAuthStore } from '../stores/auth.js';
import { useAttendanceStore } from '../stores/attendance.js';

export function useSignOut() {
  const router = useRouter();
  const auth = useAuthStore();
  const attendance = useAttendanceStore();
  const { confirmAction } = useConfirm();
  const toast = useToast();

  return async function signOut() {
    const ok = await confirmAction({
      title: 'Sign out?',
      message: 'You will need your email and password to sign back in.',
      confirmLabel: 'Sign out',
      cancelLabel: 'Stay',
    });
    if (!ok) return;
    attendance.clear();
    auth.logout();
    toast.info('Signed out.');
    router.push('/login');
  };
}
