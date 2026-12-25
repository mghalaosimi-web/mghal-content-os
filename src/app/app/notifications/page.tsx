'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/shell/AppShell';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import type { NotificationRecord } from '@/modules/saas/types';
import { SecondaryButton, StatusBadge } from '@/components/ui/DesignSystem';

export default function NotificationsPage() {
  const { workspaceId } = useUiPreferences();
  const [items, setItems] = useState<NotificationRecord[]>([]);

  const load = useCallback(async () => {
    const res = await fetch(`/api/saas/notifications?workspaceId=${encodeURIComponent(workspaceId)}`);
    const data = await res.json().catch(() => null);
    if (Array.isArray(data?.notifications)) setItems(data.notifications);
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const markRead = async (notificationId?: string) => {
    await fetch('/api/saas/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, notificationId }),
    });
    await load();
  };

  return (
    <AppShell
      titleAr="مركز الإشعارات"
      titleEn="Notifications"
      primaryAction={<SecondaryButton onClick={() => markRead()}>تحديد الكل كمقروء</SecondaryButton>}
    >
      <div className="space-y-3">
        {items.map((n) => (
          <div
            key={n.id}
            className={`exec-card flex flex-wrap items-center justify-between gap-3 p-4 ${
              n.read ? 'opacity-75' : 'border-s-4 border-s-[#B48A3E]'
            }`}
          >
            <div>
              <div className="flex items-center gap-2">
                <StatusBadge variant="info">{n.category}</StatusBadge>
                <span className="text-sm font-bold">{n.title}</span>
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">{n.body}</p>
            </div>
            <div className="flex items-center gap-2">
              <Link href={n.href} className="text-xs font-semibold text-[#1B365D] hover:underline">
                فتح العنصر
              </Link>
              {!n.read && <SecondaryButton onClick={() => markRead(n.id)}>مقروء</SecondaryButton>}
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
