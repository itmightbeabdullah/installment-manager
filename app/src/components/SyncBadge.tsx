import { useEffect, useState } from 'react';
import { endpoint, isOnline, outboxCount, useDataVersion } from '../api/client';
import { useI18n } from '../i18n';

/**
 * Sync badge: "N waiting to sync" / Synced / Offline.
 * Never blocks the UI — it is status text only.
 */
export function SyncBadge() {
  const { t } = useI18n();
  useDataVersion();
  const [online, setOnline] = useState(isOnline());

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const n = outboxCount();
  if (!endpoint()) {
    return <span className="sync-badge warn">{t('notConfigured')}</span>;
  }
  if (!online) {
    return <span className="sync-badge warn">{t('offline')}</span>;
  }
  if (n > 0) {
    return <span className="sync-badge warn">{t('waitingToSync', { n })}</span>;
  }
  return <span className="sync-badge ok">{t('synced')}</span>;
}
