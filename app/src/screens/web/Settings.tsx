import { useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { endpoint, exportAll, importAll, pullAll, syncOutbox } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n';
import type { Lang } from '../../i18n';
import { SyncBadge } from '../../components/SyncBadge';
import { APP_NAME, VERSION } from '../../config';

/**
 * Settings: language (EN/اردو), theme (light/dark — prop-drilled from App),
 * sync now, endpoint (read-only), JSON export/import, clear local data.
 */
export function SettingsScreen({
  mode,
  onToggleMode,
}: {
  mode: 'light' | 'dark';
  onToggleMode: () => void;
}) {
  const { t, lang, setLang } = useI18n();
  const { logout, user } = useAuth();
  const [msg, setMsg] = useState('');
  const [syncing, setSyncing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const syncNow = async () => {
    setSyncing(true);
    await pullAll();
    await syncOutbox();
    setSyncing(false);
    setMsg(t('saved'));
  };

  const doExport = () => {
    const blob = new Blob([exportAll()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'installment-manager-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    setMsg(t('exported'));
  };

  const doImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importAll(String(reader.result));
        setMsg(t('imported'));
      } catch {
        setMsg(t('loginFailed'));
      }
    };
    reader.readAsText(file);
  };

  const doClear = async () => {
    if (!window.confirm(t('confirmClear'))) return;
    await logout(); // logout clears im_data_v1, im_outbox_v1, im_session_v1
  };

  return (
    <div className="stack-gap">
      <Heading level={1}>{t('settings')}</Heading>
      <Text className="muted">
        {APP_NAME} v{VERSION}
        {user ? ` · ${user.name} (${user.role})` : ''}
      </Text>

      <Card padding={6}>
        <Heading level={2}>{t('language')}</Heading>
        <div className="row-actions">
          <Button
            label="English"
            variant={lang === 'en' ? 'primary' : 'secondary'}
            onClick={() => setLang('en' as Lang)}
          />
          <Button
            label="اردو"
            variant={lang === 'ur' ? 'primary' : 'secondary'}
            onClick={() => setLang('ur' as Lang)}
          />
        </div>
      </Card>

      <Card padding={6}>
        <Heading level={2}>{t('theme')}</Heading>
        <div className="row-actions">
          <Button
            label={t('lightMode')}
            variant={mode === 'light' ? 'primary' : 'secondary'}
            onClick={() => mode !== 'light' && onToggleMode()}
          />
          <Button
            label={t('darkMode')}
            variant={mode === 'dark' ? 'primary' : 'secondary'}
            onClick={() => mode !== 'dark' && onToggleMode()}
          />
        </div>
      </Card>

      <Card padding={6}>
        <Heading level={2}>{t('syncStatus')}</Heading>
        <div className="row-actions">
          <SyncBadge />
          <Button label={t('syncNow')} variant="secondary" isLoading={syncing} onClick={() => void syncNow()} />
        </div>
        <p className="muted small">
          {t('endpoint')}: {endpoint() || '—'}
        </p>
      </Card>

      <Card padding={6}>
        <Heading level={2}>{t('exportData')}</Heading>
        <div className="row-actions">
          <Button label={t('exportData')} variant="secondary" onClick={doExport} />
          <Button label={t('importData')} variant="secondary" onClick={() => fileRef.current?.click()} />
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) doImport(f);
              e.target.value = '';
            }}
          />
        </div>
      </Card>

      <Card padding={6}>
        <Heading level={2}>{t('dangerZone')}</Heading>
        <div className="row-actions">
          <Button label={t('clearData')} variant="destructive" onClick={() => void doClear()} />
          <Button label={t('logout')} variant="secondary" onClick={() => void logout()} />
        </div>
      </Card>

      {msg && (
        <p className="muted" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}
