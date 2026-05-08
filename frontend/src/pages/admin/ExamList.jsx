import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { examAPI } from '../../api/services';
import { useAuthStore } from '../../store/authStore';
import { Plus, Trash2, Edit, LogOut, Menu, X, Clock, FileText, Users } from 'lucide-react';
import { CreateExamModel } from '../../components/UI/CreateExamModel.jsx';

export default function ExamList() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  useEffect(() => {
    fetchExams();
  }, []);

  const fetchExams = async () => {
    try {
      const { data } = await examAPI.list();
      setExams(data.exams || []);
    } catch (err) {
      console.error('Failed to fetch exams:', err);
    } finally {
      setLoading(false);
    }
  };

const handleCreateExam = async (examData) => {
  try {
    // Transform the data to match backend schema
    const backendExam = {
      title: examData.title,
      description: examData.description,
      type: examData.type, // This should be 'multiple-choice', 'writing', or 'coding'
      duration: examData.duration,
      passingScore: examData.passingScore,
      status: examData.status || 'active',
      scheduledAt: examData.scheduledAt,
      generalInstructions: examData.generalInstructions,
      proctoringRules: examData.proctoringRules,
      questions: examData.questions // This already has options and correctOption
    };
    
    console.log("Sending to backend:", backendExam);
    await examAPI.create(backendExam);
    await fetchExams();
    setIsCreateModalOpen(false);
    alert('Exam created successfully!');
  } catch (err) {
    console.error('Failed to create exam:', err);
    alert(err.response?.data?.message || 'Failed to create exam');
  }
};

  const handleDeleteExam = async (id) => {
    if (!confirm('Delete this exam?')) return;
    try {
      await examAPI.delete(id);
      await fetchExams();
    } catch (err) {
      alert('Failed to delete exam');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  if (loading) return <div className="p-8 text-center text-slate-400">Loading exams...</div>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 to-slate-900">
      {/* Sidebar */}
      <div className={`fixed inset-y-0 left-0 w-64 bg-slate-900/95 border-r border-slate-800 transition-transform duration-300 z-50 ${!sidebarOpen && '-translate-x-full'}`}>
        <div className="p-6 border-b border-slate-800">
          <h1 className="text-xl font-syne font-bold text-white">Examora Admin</h1>
        </div>
        <nav className="p-6 space-y-3">
          <button onClick={() => navigate('/admin/dashboard')} className="w-full px-4 py-3 rounded-lg text-slate-300 hover:bg-slate-800 font-semibold text-left">Dashboard</button>
          <button className="w-full px-4 py-3 rounded-lg bg-electric/20 border border-electric/50 text-electric font-semibold text-left">Manage Exams</button>
        </nav>
        <div className="absolute bottom-6 left-6 right-6">
          <div className="bg-slate-800 rounded-lg p-4 mb-4 text-sm">
            <p className="text-slate-400">Logged in as</p>
            <p className="text-white font-semibold">{user?.name}</p>
            <p className="text-slate-500 text-xs">{user?.email}</p>
          </div>
          <button onClick={handleLogout} className="w-full px-4 py-3 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 font-semibold transition-colors flex items-center justify-center gap-2">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className={`transition-all duration-300 ${sidebarOpen ? 'ml-64' : 'ml-0'}`}>
        <div className="bg-slate-900/80 backdrop-blur border-b border-slate-800 sticky top-0 z-40">
          <div className="flex items-center justify-between px-6 py-4">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 rounded-lg hover:bg-slate-800">
              {sidebarOpen ? <X className="w-6 h-6 text-slate-400" /> : <Menu className="w-6 h-6 text-slate-400" />}
            </button>
            <h2 className="text-xl font-syne font-bold text-white">Manage Exams</h2>
            <button onClick={() => setIsCreateModalOpen(true)} className="px-4 py-2 rounded-lg bg-gradient-to-r from-electric to-blue-600 text-white font-semibold flex items-center gap-2">
              <Plus className="w-4 h-4" /> Create Exam
            </button>
          </div>
        </div>

        <div className="p-6">
          {exams.length === 0 ? (
            <div className="text-center text-slate-400 py-12 bg-slate-800/50 rounded-xl">No exams yet. Click "Create Exam" to get started!</div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {exams.map((exam) => (
                <div key={exam._id} className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="font-semibold text-white text-lg">{exam.title}</h3>
                    <span className="px-2 py-1 rounded-full text-xs font-semibold bg-electric/20 text-electric">{exam.type}</span>
                  </div>
                  <p className="text-sm text-slate-400 mb-4 line-clamp-2">{exam.description}</p>
                  <div className="space-y-2 mb-4 text-sm text-slate-300">
                    <div className="flex items-center gap-2"><Clock className="w-4 h-4" />{exam.duration} minutes</div>
                    <div className="flex items-center gap-2"><FileText className="w-4 h-4" />{exam.questions?.length || 0} questions</div>
                    <div className="flex items-center gap-2"><Users className="w-4 h-4" />{exam.participants?.length || 0} participants</div>
                  </div>
                  <button onClick={() => handleDeleteExam(exam._id)} className="w-full px-3 py-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors flex items-center justify-center gap-2 text-sm font-semibold">
                    <Trash2 className="w-4 h-4" /> Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Your 4-Step Modal */}
      <CreateExamModel isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} onCreate={handleCreateExam} />
    </div>
  );
}