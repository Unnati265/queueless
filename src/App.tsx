import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { Navbar } from './components/Navbar';
import { SetupRequiredBanner } from './components/SetupRequiredBanner';
import { LandingPage } from './pages/LandingPage';
import { GetTokenPage } from './pages/GetTokenPage';
import { TrackTokenPage } from './pages/TrackTokenPage';
import { UserDashboardPage } from './pages/UserDashboardPage';
import { GameLoungePage } from './pages/GameLoungePage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';

function Footer() {
  return (
    <footer className="no-print border-t border-[#101426]/8 bg-white py-10">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 text-xs text-[#101426]/60 sm:flex-row sm:px-6 lg:px-8">
        <div>
          <span className="font-display text-sm font-extrabold text-[#101426]">
            Queue<span className="text-[#7857FF]">Less</span>
          </span>{' '}
          — Skip the Line. Not Your Time.
        </div>
        <div className="flex flex-wrap items-center gap-5 font-medium">
          <Link to="/dashboard" className="hover:text-[#7857FF]">
            Dashboard
          </Link>
          <Link to="/get-token" className="hover:text-[#7857FF]">
            Join Queue
          </Link>
          <Link to="/track" className="hover:text-[#7857FF]">
            Live Track
          </Link>
          <Link to="/lounge" className="hover:text-[#7857FF]">
            Game Lounge
          </Link>
          <Link to="/settings" className="hover:text-[#7857FF]">
            Settings
          </Link>
          <Link to="/admin" className="hover:text-[#7857FF]">
            Staff Console
          </Link>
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
        <Route path="/track" element={<TrackTokenPage />} />
        <Route path="/track/:tokenNumber" element={<TrackTokenPage />} />
        <Route path="/lounge" element={<GameLoungePage />} />
        <Route path="/games" element={<GameLoungePage />} />
        <Route path="/settings" element={<ProfileSettingsPage />} />
        <Route path="/profile" element={<ProfileSettingsPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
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
            <SetupRequiredBanner />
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
