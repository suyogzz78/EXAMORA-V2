import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { examAPI, sessionAPI, userAPI } from '../../api/services';
import { CreateExamModel } from '../../components/UI/CreateExamModel.jsx'; // Import the modal
import { Users, Eye, AlertTriangle, CheckSquare, BookOpen, LogOut, Plus } from 'lucide-react';

export default function AdminDashboard() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [stats, setStats] = useState({
    totalExams: 0,
    totalStudents: 0,
    activeSessions: 0,
    violations: 0
  });
  const [recentSessions, setRecentSessions] = useState([]);

  useEffect(() => {
    fetchStats();
    fetchRecentSessions();
  }, []);

  const fetchStats = async () => {
    try {
      const [examsRes, sessionsRes] = await Promise.all([
        examAPI.list(),
        sessionAPI.list()
      ]);
      
      const sessions = sessionsRes.data.sessions || [];
      const totalViolations = sessions.reduce((sum, s) => sum + (s.violations?.length || 0), 0);
      
      setStats({
        totalExams: examsRes.data.exams?.length || 0,
        totalStudents: 0,
        activeSessions: sessions.filter(s => s.status === 'in_progress').length,
        violations: totalViolations
      });
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  };

  const fetchRecentSessions = async () => {
    try {
      const res = await sessionAPI.list();
      setRecentSessions(res.data.sessions?.slice(0, 5) || []);
    } catch (err) {
      console.error('Error fetching sessions:', err);
    }
  };

  const handleCreateExam = async (examData) => {
    try {
      const backendExam = {
        title: examData.title,
        description: examData.description,
        type: examData.type,
        duration: examData.duration,
        passingScore: examData.passingScore,
        status: 'active',
        scheduledAt: examData.scheduledAt,
        generalInstructions: examData.generalInstructions,
        proctoringRules: examData.proctoringRules,
        questions: examData.questions
      };
      
      await examAPI.create(backendExam);
      await fetchStats(); // Refresh stats after creating exam
      setIsCreateModalOpen(false);
      alert('Exam created successfully!');
    } catch (err) {
      console.error('Failed to create exam:', err);
      alert(err.response?.data?.message || 'Failed to create exam');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 to-slate-900">
      <div className="p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Admin Dashboard</h1>
            <p className="text-slate-400 mt-1">Welcome back, {user?.name}</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-slate-300">{user?.email}</span>
            <button
              onClick={handleLogout}
              className="px-4 py-2 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
        
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
            <BookOpen className="w-8 h-8 text-blue-400 mb-2" />
            <p className="text-2xl font-bold text-white">{stats.totalExams}</p>
            <p className="text-slate-400">Total Exams</p>
          </div>
          
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
            <Users className="w-8 h-8 text-green-400 mb-2" />
            <p className="text-2xl font-bold text-white">{stats.totalStudents}</p>
            <p className="text-slate-400">Total Students</p>
          </div>
          
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
            <Eye className="w-8 h-8 text-purple-400 mb-2" />
            <p className="text-2xl font-bold text-white">{stats.activeSessions}</p>
            <p className="text-slate-400">Active Sessions</p>
          </div>
          
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
            <AlertTriangle className="w-8 h-8 text-yellow-400 mb-2" />
            <p className="text-2xl font-bold text-white">{stats.violations}</p>
            <p className="text-slate-400">Total Violations</p>
          </div>
        </div>
        
        {/* Action Buttons */}
        <div className="flex gap-4 mb-8">
          <button
            onClick={() => navigate('/admin/exams')}
            className="px-6 py-3 rounded-lg bg-gradient-to-r from-electric to-blue-600 text-white font-semibold flex items-center gap-2 hover:shadow-lg hover:shadow-electric/50 transition-all"
          >
            <BookOpen className="w-5 h-5" /> Manage Exams
          </button>
          
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-6 py-3 rounded-lg bg-slate-800 border border-slate-700 text-white font-semibold flex items-center gap-2 hover:bg-slate-700 transition-all"
          >
            <Plus className="w-5 h-5" /> Quick Create Exam
          </button>
        </div>

        {/* Recent Sessions */}
        {recentSessions.length > 0 && (
          <div>
            <h2 className="text-xl font-semibold text-white mb-4">Recent Exam Sessions</h2>
            <div className="bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden">
              <table className="w-full">
                <thead className="bg-slate-800 border-b border-slate-700">
                  <tr>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Student</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Exam</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Status</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Violations</th>
                    <th className="px-6 py-3 text-left text-sm font-semibold text-slate-300">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700">
                  {recentSessions.map((session) => (
                    <tr key={session._id} className="hover:bg-slate-800/80">
                      <td className="px-6 py-4 text-sm text-white">{session.student?.name || 'N/A'}</td>
                      <td className="px-6 py-4 text-sm text-slate-300">{session.exam?.title || 'N/A'}</td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                          session.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                          session.status === 'in_progress' ? 'bg-blue-500/20 text-blue-400' :
                          session.status === 'flagged' ? 'bg-red-500/20 text-red-400' :
                          'bg-gray-500/20 text-gray-400'
                        }`}>
                          {session.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-yellow-400">{session.violations?.length || 0}</td>
                      <td className="px-6 py-4 text-sm">
                        <button
                          onClick={() => navigate(`/admin/sessions/${session._id}`)}
                          className="text-blue-400 hover:text-blue-300"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Create Exam Modal */}
      <CreateExamModel
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={handleCreateExam}
      />
    </div>
  );
}