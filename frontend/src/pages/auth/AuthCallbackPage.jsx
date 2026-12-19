import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const completeLogin = useAuthStore((state) => state.completeLogin);

  useEffect(() => {
    const completeGoogleLogin = async () => {
      try {
        const { data } = await api.get('/auth/me');
        completeLogin({ user: data.user });
        navigate('/dashboard', { replace: true });
      } catch {
        toast.error('Unable to complete Google sign-in.');
        navigate('/register', { replace: true });
      }
    };

    completeGoogleLogin();
  }, [completeLogin, navigate]);

  return null;
}