'use client';

import { useEffect, useRef } from 'react';
import { refreshAccessToken } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

export default function AuthBootstrap() {
  const initialized = useRef(false);
  const setLoading = useAuthStore((state) => state.setLoading);
  const accessToken = useAuthStore((state) => state.accessToken);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    if (accessToken) {
      setLoading(false);
      return;
    }

    setLoading(true);
    refreshAccessToken()
      .catch(() => {
        useAuthStore.getState().logout();
      })
      .finally(() => {
        useAuthStore.getState().setLoading(false);
      });
  }, [accessToken, setLoading]);

  return null;
}
