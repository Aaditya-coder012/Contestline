import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './hooks/useAuth.js';
import Navbar from './components/layout/Navbar.jsx';
import Footer from './components/layout/Footer.jsx';
import Spinner from './components/common/Spinner.jsx';
import LandingPage from './pages/LandingPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ContestDetailsPage from './pages/ContestDetailsPage.jsx';
import AnalystPage from './pages/AnalystPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import AuthCallbackPage from './pages/AuthCallbackPage.jsx';
import PrivacyPage from './pages/PrivacyPage.jsx';
import TermsPage from './pages/TermsPage.jsx';
import FloatingAssistant from './components/assistant/FloatingAssistant.jsx';
import ReminderAlertStack from './components/reminders/ReminderAlertStack.jsx';

function ProtectedRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <div className="py-24 text-center"><Spinner label="Checking your session" /></div>;
  if (status !== 'authenticated') return <Navigate to="/" replace state={{ from: location.pathname }} />;
  return children;
}

export default function App() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
      <Navbar />
      <main id="main" className="mx-auto w-full max-w-6xl overflow-x-clip px-3 py-5 sm:px-4 sm:py-8">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/analyst" element={<ProtectedRoute><AnalystPage /></ProtectedRoute>} />
          <Route path="/contests/:id" element={<ProtectedRoute><ContestDetailsPage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <ReminderAlertStack />
      <FloatingAssistant />
    </>
  );
}
