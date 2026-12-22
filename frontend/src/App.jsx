import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { homePath, useAuthStore } from './store/authStore.js';
import AppShell from './components/layout/AppShell.jsx';
import Toaster from './components/ui/Toaster.jsx';
import { PageLoader } from './components/ui/Spinner.jsx';

const Landing = lazy(() => import('./pages/Landing.jsx'));
const Login = lazy(() => import('./pages/auth/Login.jsx'));
const Register = lazy(() => import('./pages/auth/Register.jsx'));
const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard.jsx'));
const FaceEnrollment = lazy(() => import('./pages/student/FaceEnrollment.jsx'));
const ExamRoom = lazy(() => import('./pages/student/ExamRoom.jsx'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const ExamList = lazy(() => import('./pages/admin/ExamList.jsx'));
const ExamEditor = lazy(() => import('./pages/admin/ExamEditor.jsx'));
const SessionDetails = lazy(() => import('./pages/admin/SessionDetails.jsx'));

function RequireRole({ role }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={homePath(user)} replace />;
  return <Outlet />;
}

function GuestOnly() {
  const user = useAuthStore((s) => s.user);
  return user ? <Navigate to={homePath(user)} replace /> : <Outlet />;
}

export default function App() {
  const { token, status, fetchMe } = useAuthStore();

  useEffect(() => {
    if (token && status === 'checking') fetchMe();
  }, [token, status, fetchMe]);

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Toaster />
      {status === 'checking' ? (
        <PageLoader />
      ) : (
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route element={<GuestOnly />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>

            <Route element={<RequireRole role="student" />}>
              {/* The exam room runs fullscreen, outside the app shell. */}
              <Route path="/student/exams/:examId" element={<ExamRoom />} />
              <Route element={<AppShell />}>
                <Route path="/student" element={<StudentDashboard />} />
                <Route path="/student/enroll" element={<FaceEnrollment />} />
              </Route>
            </Route>

            <Route element={<RequireRole role="admin" />}>
              <Route element={<AppShell />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/exams" element={<ExamList />} />
                <Route path="/admin/exams/new" element={<ExamEditor />} />
                <Route path="/admin/exams/:examId/edit" element={<ExamEditor />} />
                <Route path="/admin/sessions/:sessionId" element={<SessionDetails />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      )}
    </BrowserRouter>
  );
}
