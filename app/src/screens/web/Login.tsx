import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n';
import { APP_NAME, MIN_PIN_LENGTH } from '../../config';
import { useMediaQuery, useOnline } from '../../components/web/hooks';
import type { User } from '../../api/types';

/**
 * Login screen (template reference: login-split — credential form on one
 * half of a two-pane split; a compact brand strip above the card on narrow
 * screens). Phases: checking → setup (first admin) | login | pin-change
 * (legacy PIN). Auth logic itself is untouched — this is UI only.
 * RTL: renders under document.dir from the language; layout uses logical
 * properties only — see src/_reference/rtl.md.
 * New strings are local to this file (EN + UR); existing keys come from i18n.
 */
const STR = {
  en: {
    brandLine: 'Every installment, tracked. Even offline.',
    offlineFirst: 'Works offline — entries sync when you are back online.',
    approvals: 'Staff entries stay pending until an admin approves them.',
    receipts: 'A receipt for every installment collected.',
    language: 'Language',
  },
  ur: {
    brandLine: 'ہر قسط کا حساب، آف لائن بھی۔',
    offlineFirst: 'آف لائن کام کرتا ہے — آن لائن آتے ہی ڈیٹا سنک ہو جاتا ہے۔',
    approvals: 'اسٹاف کی اندراجات ایڈمن کی منظوری تک زیرِ التوا رہتی ہیں۔',
    receipts: 'ہر وصول شدہ قسط کی رسید۔',
    language: 'زبان',
  },
} as const;

export function LoginScreen() {
  const { t, lang, setLang } = useI18n();
  const navigate = useNavigate();
  const auth = useAuth();
  const online = useOnline();
  const wide = useMediaQuery('(min-width: 900px)');
  const S = STR[lang];
  const [phase, setPhase] = useState<'checking' | 'setup' | 'login' | 'pin-change'>('checking');
  const [users, setUsers] = useState<User[]>([]);
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void auth.checkHasUsers().then((has) => {
      if (cancelled) return;
      if (has === null) {
        setError('bridge');
        setPhase('login');
        return;
      }
      if (!has) {
        setPhase('setup');
        return;
      }
      setPhase('login');
      void auth.fetchLoginUsers().then((u) => {
        if (!cancelled) setUsers(u);
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A legacy login lands here until the new PIN is set.
  useEffect(() => {
    if (auth.mustChangePin) setPhase('pin-change');
  }, [auth.mustChangePin]);

  const doLogin = async () => {
    setError('');
    if (!name || !pin) {
      setError(t('enterPin'));
      return;
    }
    setBusy(true);
    const res = await auth.login(name, pin);
    setBusy(false);
    if (res.ok) {
      if (res.mustChangePin) {
        setPhase('pin-change');
        return;
      }
      navigate('/', { replace: true });
      return;
    }
    setError(
      res.locked
        ? t('accountLocked', {
            n:
              (res.retryAfterSec ?? 0) >= 60
                ? `${Math.ceil((res.retryAfterSec ?? 0) / 60)} min`
                : `${res.retryAfterSec ?? 0} sec`,
          })
        : res.triesLeft !== undefined
          ? t('wrongPinTriesLeft', { n: res.triesLeft })
          : t('loginFailed'),
    );
  };

  const doCreateAdmin = async () => {
    setError('');
    if (!name || pin.length < MIN_PIN_LENGTH || !/^\d+$/.test(pin)) {
      setError(t('pinTooShort'));
      return;
    }
    setBusy(true);
    const res = await auth.createAdmin(name, pin);
    setBusy(false);
    if (res.ok) navigate('/', { replace: true });
    else setError(t('loginFailed'));
  };

  const doChangePin = async () => {
    setError('');
    if (newPin.length < MIN_PIN_LENGTH || !/^\d+$/.test(newPin)) {
      setError(t('pinTooShort'));
      return;
    }
    if (newPin !== confirmPin) {
      setError(t('pinMismatch'));
      return;
    }
    setBusy(true);
    const res = await auth.setNewPin(newPin);
    setBusy(false);
    if (res.ok) navigate('/', { replace: true });
    else setError(res.error === 'pin-too-short' ? t('pinTooShort') : t('loginFailed'));
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: wide ? 'row' : 'column',
        minHeight: '100dvh',
      }}
    >
      <div
        style={{
          flex: wide ? '0 0 480px' : '1 1 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingBlock: '2rem',
          paddingInline: '1rem',
        }}
      >
        <div style={{ width: '100%', maxWidth: 440 }}>
          <VStack gap={4}>
            <HStack justify="between" align="center">
              <div className="brand">
                <span className="brand-mark">IM</span>
                <span className="brand-text">
                  <strong>{APP_NAME}</strong>
                  <small>{t('tagline')}</small>
                </span>
              </div>
              <HStack gap={1} aria-label={S.language}>
                <Button
                  label="EN"
                  variant={lang === 'en' ? 'primary' : 'secondary'}
                  onClick={() => setLang('en')}
                  style={{ minHeight: 44 }}
                />
                <Button
                  label="اردو"
                  variant={lang === 'ur' ? 'primary' : 'secondary'}
                  onClick={() => setLang('ur')}
                  style={{ minHeight: 44 }}
                />
              </HStack>
            </HStack>

            {!wide && (
              <div
                style={{
                  background: 'var(--im-accent)',
                  color: '#fff',
                  borderRadius: 12,
                  paddingBlock: '1rem',
                  paddingInline: '1.25rem',
                }}
              >
                <strong>{S.brandLine}</strong>
              </div>
            )}

            {!online && <Banner status="warning" title={t('needInternet')} />}

            <Card padding={6}>
              <VStack gap={4}>
                <Heading level={1}>{t('loginTitle')}</Heading>
                <Text>{t('tagline')}</Text>

                {phase === 'checking' && <Text>{t('loading')}</Text>}

                {error === 'bridge' && (
                  <p className="login-error" role="alert">
                    {t('bridgeOutdated')}
                  </p>
                )}

                {phase === 'setup' && (
                  <>
                    <Heading level={2}>{t('setupAdminTitle')}</Heading>
                    <Text>{t('setupAdminHint')}</Text>
                    <TextInput label={t('yourName')} value={name} onChange={setName} />
                    <TextInput
                      label={t('pinLabel')}
                      type="password"
                      inputMode="numeric"
                      value={pin}
                      onChange={setPin}
                    />
                    {error && error !== 'bridge' && (
                      <p className="login-error" role="alert">
                        {error}
                      </p>
                    )}
                    <Button
                      label={t('createAdmin')}
                      variant="primary"
                      isLoading={busy}
                      onClick={() => void doCreateAdmin()}
                      style={{ minHeight: 44 }}
                    />
                  </>
                )}

                {phase === 'login' && (
                  <>
                    <label className="field">
                      <span className="field-label">{t('yourName')}</span>
                      <select
                        className="input"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      >
                        <option value="">— {t('yourName')} —</option>
                        {users.map((u) => (
                          <option key={u.id} value={u.name}>
                            {u.name} — {u.role}
                          </option>
                        ))}
                      </select>
                    </label>
                    <TextInput
                      label={t('enterPin')}
                      type="password"
                      inputMode="numeric"
                      value={pin}
                      onChange={(v) => {
                        setPin(v);
                        setError('');
                      }}
                      onEnter={() => void doLogin()}
                    />
                    {error && error !== 'bridge' && (
                      <p className="login-error" role="alert">
                        {error}
                      </p>
                    )}
                    <Button
                      label={t('login')}
                      variant="primary"
                      isLoading={busy}
                      onClick={() => void doLogin()}
                      style={{ minHeight: 44 }}
                    />
                  </>
                )}

                {phase === 'pin-change' && (
                  <>
                    <Heading level={2}>{t('changePinTitle')}</Heading>
                    <Text>{t('changePinHint')}</Text>
                    <TextInput
                      label={t('newPin')}
                      type="password"
                      inputMode="numeric"
                      value={newPin}
                      onChange={setNewPin}
                    />
                    <TextInput
                      label={t('confirmPin')}
                      type="password"
                      inputMode="numeric"
                      value={confirmPin}
                      onChange={setConfirmPin}
                    />
                    {error && error !== 'bridge' && (
                      <p className="login-error" role="alert">
                        {error}
                      </p>
                    )}
                    <Button
                      label={t('save')}
                      variant="primary"
                      isLoading={busy}
                      onClick={() => void doChangePin()}
                      style={{ minHeight: 44 }}
                    />
                  </>
                )}
              </VStack>
            </Card>
          </VStack>
        </div>
      </div>

      {wide && (
        <div
          style={{
            flex: '1 1 auto',
            background: 'var(--im-accent)',
            color: '#fff',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            paddingBlock: '3rem',
            paddingInline: '3rem',
          }}
        >
          <h1 style={{ color: '#fff', fontSize: '2rem', lineHeight: 1.3, margin: 0 }}>
            {S.brandLine}
          </h1>
          <p style={{ opacity: 0.92, fontSize: '1.1rem' }}>{t('tagline')}</p>
          <ul style={{ lineHeight: 2, paddingInlineStart: '1.25rem', marginBlockStart: '1rem' }}>
            <li>{S.offlineFirst}</li>
            <li>{S.approvals}</li>
            <li>{S.receipts}</li>
          </ul>
        </div>
      )}
    </div>
  );
}
