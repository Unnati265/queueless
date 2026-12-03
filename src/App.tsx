import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { Navbar } from './components/Navbar';
import { LiveTickerBar } from './components/LiveTickerBar';
import { LandingPage } from './pages/LandingPage';
import { GetTokenPage } from './pages/GetTokenPage';
import { TrackTokenPage } from './pages/TrackTokenPage';
import { UserDashboardPage } from './pages/UserDashboardPage';
import { GameLoungePage } from './pages/GameLoungePage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { isSupabaseConfigured } from './lib/supabase';

const RESET_KEYS = [
  'queueless_ui_prefs_v1',
  'queueless_saved_locations_v1',
  'queueless_contact_draft_v1',
  'queueless_arcade_highscore_v1',
  'queueless_pass_history_v1',
];

function Footer() {
  const resetLocalPreferences = () => {
    try {
      RESET_KEYS.forEach((key) => {
        window.localStorage.removeItem(key);
        window.sessionStorage.removeItem(key);
      });
    } catch {
      // Ignore unavailable storage
    }
    window.location.assign('/');
  };

  return (
    <footer className="no-print border-t border-[#101426]/8 bg-[#101426] py-12 text-white/70">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <span className="font-display text-lg font-extrabold text-white">
              Queue<span className="text-[#38D9E6]">Less</span>
            </span>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-white/60">
              Skip the Line. Not Your Time. Real-time digital tokens, commute-synced
              arrival alerts and waiting-lounge games for modern public service.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {['Clinics', 'Civic Offices', 'Banks', 'Service Desks'].map((sector) => (
                <Link
                  key={sector}
                  to="/#directory"
                  className="rounded-full border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/70 transition hover:border-[#38D9E6]/45 hover:text-white"
                >
                  {sector}
                </Link>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#38D9E6]">
              Product
            </h3>
            <ul className="mt-3 space-y-2 text-xs font-medium">
              <li><Link to="/#features" className="hover:text-white">Features</Link></li>
              <li><Link to="/#directory" className="hover:text-white">Live Queues</Link></li>
              <li><Link to="/#pricing" className="hover:text-white">Pricing</Link></li>
              <li><Link to="/#calculator" className="hover:text-white">Savings Calculator</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#38D9E6]">
              Workspace
            </h3>
            <ul className="mt-3 space-y-2 text-xs font-medium">
              <li><Link to="/dashboard" className="hover:text-white">Dashboard</Link></li>
              <li><Link to="/get-token" className="hover:text-white">Join a Queue</Link></li>
              <li><Link to="/track" className="hover:text-white">Live Tracker</Link></li>
              <li><Link to="/lounge" className="hover:text-white">Game Lounge</Link></li>
              <li><Link to="/admin" className="hover:text-white">Staff Console</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#38D9E6]">
              Trust &amp; Status
            </h3>
            <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-white/55">
              <span
                className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                  isSupabaseConfigured ? 'bg-[#22C58B]' : 'bg-white/35'
                }`}
              />
              {isSupabaseConfigured
                ? 'Live PostgreSQL & Supabase Realtime engine connected.'
                : 'Preview mode — live queue data appears once Supabase credentials are configured.'}
            </p>
            <button
              type="button"
              onClick={resetLocalPreferences}
              className="mt-4 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-white/80 transition hover:border-[#7857FF]/60 hover:text-white"
            >
              Reset local UI preferences
            </button>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-5 text-[11px] text-white/45 sm:flex-row sm:items-center">
          <span>© {new Date().getFullYear()} QueueLess. Built for calmer public spaces.</span>
          <span className="font-mono">Skip the Line. Not Your Time.</span>
        </div>
      </div>
    </footer>
  );
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/dashboard" element={<UserDashboardPage />} />
        <Route path="/get-token" element={<GetTokenPage />} />
        <Route path="/join" element={<GetTokenPage />} />
        <Route path="/track" element={<TrackTokenPage />} />
        <Route path="/track/:tokenNumber" element={<TrackTokenPage />} />
        <Route path="/lounge" element={<GameLoungePage />} />
        <Route path="/games" element={<GameLoungePage />} />
        <Route path="/settings" element={<ProfileSettingsPage />} />
        <Route path="/profile" element={<ProfileSettingsPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/staff" element={<AdminDashboardPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

export function App() {
  return (
    <AuthProvider>
      <PreferencesProvider>
        <BrowserRouter>
          <div className="flex min-h-screen flex-col bg-[#F7F8FC] text-[#101426]">
            <Navbar />
            <LiveTickerBar />
            <main className="flex-1">
              <AnimatedRoutes />
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </PreferencesProvider>
    </AuthProvider>
  );
}

export default App;
