import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Theme } from '@astryxdesign/core/theme';
import { Button } from '@astryxdesign/core/Button';
import { brandTheme } from './theme';
import { APP_NAME } from './config';
import { useAuth } from './auth/AuthContext';
import { useI18n } from './i18n';
import { getData, useDataVersion } from './api/client';
import { SyncBadge } from './components/SyncBadge';
import { LoginScreen } from './screens/web/Login';
import { DashboardScreen } from './screens/web/Dashboard';
import { CustomersScreen } from './screens/web/Customers';
import { ApprovalsScreen } from './screens/web/Approvals';
import { CashScreen } from './screens/web/Cash';
import { ExpensesScreen } from './screens/web/Expenses';
import { StockScreen } from './screens/web/Stock';
import { TeamScreen } from './screens/web/Team';
import { SettingsScreen } from './screens/web/Settings';
import { HomeScreen } from './screens/phone/Home';
import { CollectScreen } from './screens/phone/Collect';
import { CustomerDetailScreen } from './screens/phone/CustomerDetail';

type ColorMode = 'light' | 'dark';
const MODE_KEY = 'im_color_mode';

function readMode(): ColorMode {
  try {
    return localStorage.getItem(MODE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** Unauthenticated users only see /login. */
function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthed, mustChangePin } = useAuth();
  if (!isAuthed && !mustChangePin) return <Navigate to="/login" replace />;
  if (mustChangePin) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

/** Admin-only routes: staff are bounced to the dashboard. */
function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== 'admin') return <Navigate to="/" replace />;
  return <>{children}</>;
}

interface NavEntry {
  to: string;
  label: string;
  badge?: number;
}

function AppShell({ mode, onToggleMode }: { mode: ColorMode; onToggleMode: () => void }) {
  const { t, lang, setLang } = useI18n();
  const { user, logout } = useAuth();
  const location = useLocation();
  useDataVersion();
  const pendingCount = getData().Pending.length;
  const isAdmin = user?.role === 'admin';

  const nav: NavEntry[] = [
    { to: '/', label: t('dashboard') },
    { to: '/customers', label: t('customers') },
    { to: '/collect', label: t('collectInstallment') },
  ];
  if (isAdmin) {
    nav.push({ to: '/approvals', label: t('approvals'), badge: pendingCount || undefined });
  }
  const moneyNav: NavEntry[] = isAdmin
    ? [
        { to: '/cash', label: t('cashAccounts') },
        { to: '/expenses', label: t('expenses') },
        { to: '/stock', label: t('stock') },
        { to: '/team', label: t('teamRoles') },
      ]
    : [];

  const isActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Sections">
        <div className="brand">
          <span className="brand-mark">IM</span>
          <span className="brand-text">
            <strong>{APP_NAME}</strong>
            <small>{t('tagline')}</small>
          </span>
        </div>
        <nav className="side-nav">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={`nav-item ${isActive(n.to) ? 'active' : ''}`}>
              {n.label}
              {n.badge !== undefined && <span className="count-badge">{n.badge}</span>}
            </NavLink>
          ))}
          {moneyNav.length > 0 && (
            <>
              <div className="nav-group">Money</div>
              {moneyNav.map((n) => (
                <NavLink key={n.to} to={n.to} className={`nav-item ${isActive(n.to) ? 'active' : ''}`}>
                  {n.label}
                </NavLink>
              ))}
            </>
          )}
          <NavLink to="/settings" className={`nav-item ${isActive('/settings') ? 'active' : ''}`}>
            {t('settings')}
          </NavLink>
        </nav>
        <div className="sidebar-user">
          {user && (
            <div className="user-chip">
              <span className="avatar">{user.name.charAt(0).toUpperCase()}</span>
              <span className="user-meta">
                <strong>{user.name}</strong>
                <small>{user.role}</small>
              </span>
            </div>
          )}
          <Button label={t('logout')} variant="secondary" onClick={() => void logout()} />
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark">IM</span>
            <span className="brand-text">
              <strong>{APP_NAME}</strong>
            </span>
          </div>
          <div className="topbar-actions">
            <SyncBadge />
            <Button
              label={mode === 'light' ? '☾' : '☀'}
              variant="ghost"
              isIconOnly
              onClick={onToggleMode}
            />
            <Button
              label={lang === 'en' ? 'اردو' : 'EN'}
              variant="ghost"
              onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}
            />
          </div>
        </header>
        <main className="page">
          <Outlet />
        </main>
      </div>

      <nav className="bottom-tabs" aria-label="Sections">
        <NavLink to="/home" className={({ isActive }) => (isActive ? 'active' : '')}>
          {t('home')}
        </NavLink>
        <NavLink to="/customers" className={({ isActive }) => (isActive ? 'active' : '')}>
          {t('customers')}
        </NavLink>
        {isAdmin && (
          <NavLink to="/cash" className={({ isActive }) => (isActive ? 'active' : '')}>
            {t('cash')}
          </NavLink>
        )}
        <NavLink to="/settings" className={({ isActive }) => (isActive ? 'active' : '')}>
          {t('settings')}
        </NavLink>
      </nav>
    </div>
  );
}

export default function App() {
  const [mode, setMode] = useState<ColorMode>(readMode);

  useEffect(() => {
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      /* ignore */
    }
  }, [mode]);

  const toggleMode = () => setMode((m) => (m === 'light' ? 'dark' : 'light'));

  return (
    <Theme theme={brandTheme} mode={mode}>
      <Routes>
        <Route path="/login" element={<LoginScreen />} />
        <Route
          element={
            <RequireAuth>
              <AppShell mode={mode} onToggleMode={toggleMode} />
            </RequireAuth>
          }
        >
          <Route path="/" element={<DashboardScreen />} />
          <Route path="/home" element={<HomeScreen />} />
          <Route path="/customers" element={<CustomersScreen />} />
          <Route path="/customers/:id" element={<CustomerDetailScreen />} />
          <Route path="/collect" element={<CollectScreen />} />
          <Route path="/collect/:customerId" element={<CollectScreen />} />
          <Route
            path="/approvals"
            element={
              <RequireAdmin>
                <ApprovalsScreen />
              </RequireAdmin>
            }
          />
          <Route
            path="/cash"
            element={
              <RequireAdmin>
                <CashScreen />
              </RequireAdmin>
            }
          />
          <Route
            path="/expenses"
            element={
              <RequireAdmin>
                <ExpensesScreen />
              </RequireAdmin>
            }
          />
          <Route
            path="/stock"
            element={
              <RequireAdmin>
                <StockScreen />
              </RequireAdmin>
            }
          />
          <Route
            path="/team"
            element={
              <RequireAdmin>
                <TeamScreen />
              </RequireAdmin>
            }
          />
          <Route path="/settings" element={<SettingsScreen mode={mode} onToggleMode={toggleMode} />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Theme>
  );
}
