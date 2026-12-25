'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { OwnerAuthGate } from '@/components/OwnerAuthGate';
import { ExecutiveDashboard } from '@/components/executive/ExecutiveDashboard';

type AuthState = 'CHECKING' | 'UNAUTHENTICATED' | 'UNCONFIGURED' | 'AUTHENTICATED';

export default function ContentStudioPage() {
  const [authState, setAuthState] = useState<AuthState>('CHECKING');

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/session');
      const data = await res.json().catch(() => null);
      if (!data?.configured) {
        setAuthState('UNCONFIGURED');
      } else if (data?.authenticated) {
        setAuthState('AUTHENTICATED');
      } else {
        setAuthState('UNAUTHENTICATED');
      }
    } catch {
      setAuthState('UNAUTHENTICATED');
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkSession();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [checkSession]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
    setAuthState('UNAUTHENTICATED');
  };

  if (authState === 'CHECKING') {
    return (
      <main dir="rtl" className="min-h-screen flex items-center justify-center bg-[#F4F6F9] text-[#0F1C2E]">
        <div className="exec-card px-6 py-5 text-sm font-semibold">
          جارٍ التحقق من الجلسة الإدارية...
        </div>
      </main>
    );
  }

  if (authState === 'UNCONFIGURED' || authState === 'UNAUTHENTICATED') {
    return (
      <OwnerAuthGate
        configured={authState !== 'UNCONFIGURED'}
        onAuthenticated={() => setAuthState('AUTHENTICATED')}
      />
    );
  }

  return <ExecutiveDashboard onLogout={handleLogout} />;
}
