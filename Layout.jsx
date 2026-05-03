import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  LogOut,
  Moon,
  PlusCircle,
  Sun,
  SunMoon,
  Link2,
  Bell,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useEffect, useState } from 'react';
import api from '../api/client';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [openBell, setOpenBell] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get('/notifications');
        if (!cancelled) setNotifications(data.notifications || []);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const unread = notifications.filter((n) => !n.read).length;

  const cycleTheme = () => {
    const order = ['light', 'dark', 'system'];
    const i = order.indexOf(theme);
    setTheme(order[(i + 1) % order.length]);
  };

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : SunMoon;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/dashboard" className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-brand-700 dark:text-brand-400">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white shadow-soft dark:shadow-soft-dark">
              <Link2 className="h-5 w-5" />
            </span>
            ChainTask
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            <NavLink
              to="/dashboard"
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`
              }
            >
              Dashboard
            </NavLink>
            <NavLink
              to="/chains/new"
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`
              }
            >
              New chain
            </NavLink>
          </nav>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenBell((o) => !o)}
                className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unread > 0 && (
                  <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
                )}
              </button>
              {openBell && (
                <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Notifications</p>
                  {notifications.length === 0 && (
                    <p className="px-2 py-4 text-sm text-slate-500">No notifications yet.</p>
                  )}
                  {notifications.map((n) => (
                    <div
                      key={n._id}
                      className={`rounded-lg px-2 py-2 text-sm ${n.read ? 'text-slate-500' : 'bg-brand-50/80 dark:bg-brand-900/20'}`}
                    >
                      <p className="font-medium text-slate-800 dark:text-slate-200">{n.title}</p>
                      <p className="text-slate-600 dark:text-slate-400">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={cycleTheme}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              title="Toggle theme"
            >
              <ThemeIcon className="h-5 w-5" />
            </button>

            <span className="hidden text-sm text-slate-600 dark:text-slate-400 sm:inline">{user?.name}</span>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
        <div className="flex border-t border-slate-100 px-4 py-2 sm:hidden dark:border-slate-800">
          <NavLink
            to="/dashboard"
            className="flex flex-1 items-center justify-center gap-1 rounded-lg py-2 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            <LayoutDashboard className="h-4 w-4" /> Home
          </NavLink>
          <NavLink
            to="/chains/new"
            className="flex flex-1 items-center justify-center gap-1 rounded-lg py-2 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            <PlusCircle className="h-4 w-4" /> New
          </NavLink>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>

      
    </div>
  );
}
