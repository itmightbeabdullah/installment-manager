import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { TextInput } from '@astryxdesign/core/TextInput';
import { addUser, listUsers, removeUser, updateUser } from '../../api/client';
import type { User } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { useI18n } from '../../i18n';
import { MIN_PIN_LENGTH } from '../../config';

/**
 * Team & roles (admin only). Lists users from the Sheet, adds staff
 * (6+ digit PIN), deactivates/reactivates, removes.
 */
export function TeamScreen() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [role, setRole] = useState<'staff' | 'admin'>('staff');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    const res = await listUsers();
    if (res && res.ok && Array.isArray(res.users)) setUsers(res.users as User[]);
    setLoading(false);
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const add = async () => {
    setError('');
    if (!name.trim() || pin.length < MIN_PIN_LENGTH || !/^\d+$/.test(pin)) {
      setError(t('pinTooShort'));
      return;
    }
    const res = await addUser({ name: name.trim(), pin, role });
    if (res && res.ok) {
      setName('');
      setPin('');
      void refresh();
    } else {
      setError(res.error === 'forbidden' ? t('forbidden') : t('loginFailed'));
    }
  };

  return (
    <div className="stack-gap">
      <Heading level={1}>{t('teamRoles')}</Heading>

      <Card padding={6}>
        <Heading level={2}>{t('addStaff')}</Heading>
        <div className="form" style={{ marginBlockStart: '0.75rem' }}>
          <TextInput label={t('staffName')} value={name} onChange={setName} />
          <TextInput
            label={t('pinLabel')}
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={setPin}
          />
          <label className="field">
            <span className="field-label">{t('role')}</span>
            <select className="input" value={role} onChange={(e) => setRole(e.target.value as 'staff' | 'admin')}>
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}
          <div>
            <Button label={t('add')} variant="primary" onClick={() => void add()} />
          </div>
        </div>
      </Card>

      <Heading level={2}>{t('members')}</Heading>
      {loading ? (
        <p className="muted">{t('loading')}</p>
      ) : users.length === 0 ? (
        <Card padding={6}>
          <div className="empty">
            <div className="empty-title">{t('noMembers')}</div>
          </div>
        </Card>
      ) : (
        <div className="list">
          {users.map((u) => (
            <div key={u.id} className="list-row" style={{ cursor: 'default' }}>
              <span className="list-main">
                <strong>{u.name}</strong>
                <small>{u.role}</small>
              </span>
              <span className="list-side">
                <span className={u.active === false ? 'badge danger' : 'badge ok'}>
                  {u.active === false ? t('deactivated') : t('active')}
                </span>
              </span>
              <span className="row-actions" style={{ marginBlockStart: 0 }}>
                <Button
                  label={u.active === false ? t('active') : t('deactivated')}
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void updateUser({ id: u.id, active: u.active === false }).then(() => refresh())
                  }
                />
                {user?.id !== u.id && (
                  <Button
                    label={t('delete')}
                    variant="destructive"
                    size="sm"
                    onClick={() => void removeUser(u.id).then(() => refresh())}
                  />
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
