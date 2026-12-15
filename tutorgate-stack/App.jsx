import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import Home from '@/pages/Home';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Mfa from '@/pages/Mfa';
import FindTutors from '@/pages/FindTutors';
import TutorDetail from '@/pages/TutorDetail';
import ApplyTutor from '@/pages/ApplyTutor';
import Dashboard from '@/pages/Dashboard';
import Account from '@/pages/Account';
import Messages from '@/pages/Messages';
import TestMyWard from '@/pages/TestMyWard';
import ExamRoom from '@/pages/ExamRoom';
import Resources from '@/pages/Resources';
import Welcome from '@/pages/Welcome';
import ApplyFamily from '@/pages/ApplyFamily';
import ApplySchool from '@/pages/ApplySchool';
import MyId from '@/pages/MyId';
import PublicId from '@/pages/PublicId';
import Subscribe from '@/pages/Subscribe';
import PaymentReturn from '@/pages/PaymentReturn';
import AdminConsole from '@/pages/AdminConsole';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/mfa" element={<Mfa />} />

      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/tutors" element={<FindTutors />} />
          <Route path="/tutors/:id" element={<TutorDetail />} />
          <Route path="/tutor/apply" element={<ApplyTutor />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/account" element={<Account />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/test-my-ward" element={<TestMyWard />} />
          <Route path="/test-my-ward/paper/:id" element={<ExamRoom />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/apply-family" element={<ApplyFamily />} />
          <Route path="/apply-school" element={<ApplySchool />} />
          <Route path="/my-id" element={<MyId />} />
          <Route path="/id/:publicId" element={<PublicId />} />
          <Route path="/subscribe" element={<Subscribe />} />
          <Route path="/payment-return" element={<PaymentReturn />} />
          <Route path="/admin" element={<AdminConsole />} />
        </Route>
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App