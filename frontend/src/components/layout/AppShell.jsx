import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { ClipboardList, LayoutDashboard, LogOut, Menu, ScanFace, X } from 'lucide-react';
import Logo from '../ui/Logo.jsx';
import ThemeToggle from '../ui/ThemeToggle.jsx';
import { useAuthStore } from '../../store/authStore.js';

const NAV = {
  admin: [
    { to: '/admin', label: 'Monitor', icon: LayoutDashboard, end: true },
    { to: '/admin/exams', label: 'Exams', icon: ClipboardList },
  ],
  student: [
    { to: '/student', label: 'My exams', icon: LayoutDashboard, end: true },
    { to: '/student/enroll', label: 'Face ID', icon: ScanFace },
  ],
};

export default function AppShell() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const items = NAV[user?.role] || [];

  const signOut = () => {
    logout();
    navigate('/login');
  };

  const nav = (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            clsx(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              isActive ? 'bg-brand/10 text-brand' : 'text-muted hover:bg-sunken hover:text-ink'
            )
          }
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );

  const account = (
    <div className="border-t border-line pt-4">
      <p className="truncate text-sm font-semibold">{user?.name}</p>
      <p className="truncate text-xs text-muted">{user?.email}</p>
      <div className="mt-3 flex items-center justify-between">
        <button onClick={signOut} className="inline-flex items-center gap-2 rounded-md text-sm text-muted hover:text-ink">
          <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
        </button>
        <ThemeToggle />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col justify-between border-r border-line bg-surface p-5 lg:flex">
        <div className="space-y-8">
          <Logo to={items[0]?.to || '/'} />
          {nav}
        </div>
        {account}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface/95 px-4 py-3 backdrop-blur lg:hidden">
        <Logo to={items[0]?.to || '/'} />
        <button onClick={() => setOpen(true)} className="rounded-md p-2 text-ink" aria-label="Open menu" aria-expanded={open}>
          <Menu className="h-5 w-5" />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="ml-auto flex h-full w-72 flex-col justify-between bg-surface p-5" onClick={(e) => e.stopPropagation()}>
            <div className="space-y-6">
              <div className="flex justify-end">
                <button onClick={() => setOpen(false)} className="rounded-md p-2" aria-label="Close menu">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {nav}
            </div>
            {account}
          </div>
        </div>
      )}

      <main id="main" className="min-w-0 px-4 py-6 sm:px-8 lg:py-10">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function PageHeader({ title, description, actions, back }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back}
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
