import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  Gamepad2,
  LayoutDashboard,
  Menu,
  Settings,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { pathname } = useLocation();
  const { isStaffOrAdmin } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Overview', to: '/' },
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Join Queue', to: '/get-token', icon: Ticket },
    { label: 'Live Track', to: '/track', icon: Activity },
    { label: 'Game Lounge', to: '/lounge', icon: Gamepad2 },
    {
      label: isStaffOrAdmin ? 'Staff Console' : 'Staff',
      to: '/admin',
      icon: ShieldCheck,
    },
  ];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#101426]/8 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="group flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#101426] shadow-sm transition group-hover:bg-[#7857FF]">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 text-[#38D9E6]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 7h10" />
              <path d="M4 12h7" />
              <path d="M4 17h13" />
              <circle cx="18" cy="12" r="3" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="font-display text-lg font-extrabold tracking-tight text-[#101426]">
              Queue<span className="text-[#7857FF]">Less</span>
            </span>
            <span className="hidden text-[10px] font-medium tracking-wide text-[#101426]/50 sm:block">
              Skip the Line. Not Your Time.
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const active =
              item.to === '/'
                ? pathname === '/'
                : pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'text-[#101426]'
                    : 'text-[#101426]/65 hover:bg-[#F7F8FC] hover:text-[#101426]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 -z-10 rounded-xl border border-[#7857FF]/20 bg-[#E9E5FF]/65"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                {Icon && (
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      active ? 'text-[#7857FF]' : 'text-[#101426]/50'
                    }`}
                  />
                )}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link
            to="/settings"
            aria-label="Profile and settings"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${
              pathname.startsWith('/settings')
                ? 'border-[#7857FF]/40 bg-[#E9E5FF]/70 text-[#7857FF]'
                : 'border-[#101426]/10 bg-white text-[#101426]/70 hover:border-[#7857FF]/35 hover:text-[#7857FF]'
            }`}
          >
            <Settings className="h-4 w-4" />
          </Link>
          <Link
            to="/get-token"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#7857FF] px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-[#7857FF]/25 transition hover:bg-[#6542F5] active:scale-[0.98]"
          >
            <Ticket className="h-3.5 w-3.5 text-[#38D9E6]" />
            Join a Queue
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#101426]/10 bg-white text-[#101426] lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-[#101426]/10 bg-white lg:hidden"
          >
            <div className="flex flex-col gap-1 px-4 py-3">
              {[...navItems, { label: 'Profile & Settings', to: '/settings', icon: Settings }].map(
                (item) => {
                  const Icon = item.icon;
                  const active =
                    item.to === '/'
                      ? pathname === '/'
                      : pathname.startsWith(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                        active
                          ? 'bg-[#E9E5FF]/70 text-[#7857FF]'
                          : 'text-[#101426]/80 hover:bg-[#F7F8FC]'
                      }`}
                    >
                      {Icon && <Icon className="h-4 w-4" />}
                      {item.label}
                    </Link>
                  );
                }
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
