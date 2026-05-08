import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import Landing from './pages/Landing';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import FaceRegistration from './pages/FaceRegistration';
import AdminDashboard from './pages/admin/AdminDashboard';
import ExamList from './pages/admin/ExamList';
import StudentDashboard from './pages/student/StudentDashboard';
import ExamRoom from './pages/student/ExamRoom';
import SessionDetails from './pages/admin/SessionDetails'; // Add this import

function ProtectedRoute({ children, requiredRole }) {
  const { user } = useAuthStore();
  if (!user) return <Navigate to="/login" />;
  if (requiredRole && user.role !== requiredRole) return <Navigate to="/" />;
  return children;
}

function App() {
  const { token, fetchMe } = useAuthStore();

  useEffect(() => {
    if (token) fetchMe();
  }, [token]);

  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/face-register" element={
          <ProtectedRoute>
            <FaceRegistration />
          </ProtectedRoute>
        } />
        
        {/* Admin Routes */}
        <Route path="/admin/dashboard" element={
          <ProtectedRoute requiredRole="admin">
            <AdminDashboard />
          </ProtectedRoute>
        } />
        <Route path="/admin/exams" element={
          <ProtectedRoute requiredRole="admin">
            <ExamList />
          </ProtectedRoute>
        } />
        <Route path="/admin/sessions/:sessionId" element={
          <ProtectedRoute requiredRole="admin">
            <SessionDetails />
          </ProtectedRoute>
        } />
        
        {/* Student Routes */}
        <Route path="/student/dashboard" element={
          <ProtectedRoute requiredRole="student">
            <StudentDashboard />
          </ProtectedRoute>
        } />
        <Route path="/student/exam/:sessionId" element={
          <ProtectedRoute requiredRole="student">
            <ExamRoom />
          </ProtectedRoute>
        } />
        
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;