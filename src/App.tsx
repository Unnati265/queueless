import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { SetupRequiredBanner } from './components/SetupRequiredBanner';
import { LandingPage } from './pages/LandingPage';
import { GetTokenPage } from './pages/GetTokenPage';
import { TrackTokenPage } from './pages/TrackTokenPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';

function Footer() {
  return (
    <footer className="no-print border-t border-[#E7E0D2] bg-white/80 py-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-[#0B1B3A]/60 sm:flex-row sm:px-6 lg:px-8">
        <div>
          <span className="font-display font-bold text-[#0B1B3A]">QueueLess</span> — Skip the Line. Not Your Time.
        </div>
        <div className="flex items-center gap-4">
          <span>PostgreSQL + Supabase Realtime</span>
          <span>•</span>
          <span>Multi-Location Queue Engine</span>
        </div>
      </div>
    </footer>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-[#FAF8F4] text-[#0B1B3A]">
          <Navbar />
          <SetupRequiredBanner />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/get-token" element={<GetTokenPage />} />
              <Route path="/track" element={<TrackTokenPage />} />
              <Route path="/track/:tokenNumber" element={<TrackTokenPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
