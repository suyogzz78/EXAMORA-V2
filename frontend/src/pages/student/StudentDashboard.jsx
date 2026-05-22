import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";
import { examAPI, sessionAPI, userAPI } from "../../api/services";
import {
  BookOpen,
  Clock,
  Award,
  CheckCircle,
  XCircle,
  Eye,
  LogOut,
  FileText,
} from "lucide-react";

export default function StudentDashboard() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [exams, setExams] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [faceStatus, setFaceStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedSession, setExpandedSession] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

 const fetchData = async () => {
  try {
    const [examsRes, sessionsRes, faceRes] = await Promise.all([
      examAPI.list(),
      sessionAPI.list(),
      userAPI.getFaceStatus()
    ]);
    
    setExams(examsRes.data.exams || []);
    
    // Sort sessions: newest first
    const allSessions = sessionsRes.data.sessions || [];
    const sortedSessions = allSessions.sort((a, b) => 
      new Date(b.createdAt) - new Date(a.createdAt)
    );
    setSessions(sortedSessions);
    setFaceStatus(faceRes.data);
    
    // Debug log to see face status
    console.log('Face status from API:', faceRes.data);
  } catch (err) {
    console.error('Error fetching data:', err);
  } finally {
    setLoading(false);
  }
};

  const handleStartExam = async (examId) => {
    if (!faceStatus?.faceRegistered) {
      alert("Please register your face first before taking exams");
      navigate("/face-register");
      return;
    }

    try {
      const res = await sessionAPI.start(examId);
      const session = res.data.session;
      navigate(`/student/exam/${session._id}`);
    } catch (err) {
      console.error("Error starting exam:", err);
      alert("Failed to start exam. Please try again.");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const getGradeColor = (percentage) => {
    if (percentage >= 80) return "text-green-400";
    if (percentage >= 60) return "text-yellow-400";
    return "text-red-400";
  };

  const getStatusBadge = (session) => {
    if (session.status === "completed") {
      if (session.score !== null && session.score !== undefined) {
        const percentage = (session.score / session.totalPoints) * 100;
        const passed = percentage >= (session.exam?.passingScore || 60);
        return (
          <span
            className={`px-2 py-1 rounded-full text-xs font-semibold ${passed ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}
          >
            {passed ? "✓ PASSED" : "✗ FAILED"}
          </span>
        );
      }
      return (
        <span className="px-2 py-1 rounded-full text-xs font-semibold bg-yellow-500/20 text-yellow-400">
          Awaiting Grade
        </span>
      );
    }
    return (
      <span className="px-2 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-400">
        In Progress
      </span>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 to-slate-900 flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    );
  }

  const inProgressSessions = sessions.filter((s) => s.status === "in_progress");
  const completedSessions = sessions.filter((s) => s.status === "completed");

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 to-slate-900">
      <div className="p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">Student Dashboard</h1>
            <p className="text-slate-400 mt-1">Welcome back, {user?.name}</p>
          </div>
          <div className="flex items-center gap-4">
            <div
              className={`px-3 py-2 rounded-lg flex items-center gap-2 ${
                faceStatus?.faceRegistered
                  ? "bg-green-500/20 text-green-400"
                  : "bg-yellow-500/20 text-yellow-400"
              }`}
            >
              {faceStatus?.faceRegistered
                ? "✓ Face Registered"
                : "⚠ Face Not Registered"}
            </div>

            {/* Add Refresh Button */}
            <button
              onClick={() => fetchData()}
              className="px-3 py-2 rounded-lg bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 transition-colors flex items-center gap-2"
              title="Refresh Data"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              Refresh
            </button>

            <button
              onClick={() => navigate("/face-register")}
              className="px-3 py-2 rounded-lg bg-electric/20 text-electric hover:bg-electric/30 transition-colors flex items-center gap-2"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
              Re-register Face
            </button>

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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
            <BookOpen className="w-8 h-8 text-blue-400 mb-2" />
            <p className="text-2xl font-bold text-white">{exams.length}</p>
            <p className="text-slate-400">Available Exams</p>
          </div>
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
            <Clock className="w-8 h-8 text-yellow-400 mb-2" />
            <p className="text-2xl font-bold text-white">
              {inProgressSessions.length}
            </p>
            <p className="text-slate-400">In Progress</p>
          </div>
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
            <Award className="w-8 h-8 text-green-400 mb-2" />
            <p className="text-2xl font-bold text-white">
              {completedSessions.length}
            </p>
            <p className="text-slate-400">Completed Exams</p>
          </div>
        </div>

        {/* Available Exams Section */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-400" />
            Available Exams
          </h2>

          {exams.length === 0 ? (
            <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-8 text-center">
              <p className="text-slate-400">No exams available at the moment</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {exams.map((exam) => {
                const existingSession = sessions.find(
                  (s) => s.exam?._id === exam._id && s.status === "in_progress",
                );
                const completedSession = sessions.find(
                  (s) => s.exam?._id === exam._id && s.status === "completed",
                );

                return (
                  <div
                    key={exam._id}
                    className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 hover:border-slate-600 transition-all"
                  >
                    <h3 className="text-lg font-semibold text-white mb-2">
                      {exam.title}
                    </h3>
                    <p className="text-slate-400 text-sm mb-4 line-clamp-2">
                      {exam.description || "No description"}
                    </p>

                    <div className="space-y-2 mb-4">
                      <div className="flex items-center gap-2 text-sm text-slate-400">
                        <Clock className="w-4 h-4" />
                        <span>Duration: {exam.duration} minutes</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-slate-400">
                        <Award className="w-4 h-4" />
                        <span>Passing Score: {exam.passingScore}%</span>
                      </div>
                    </div>

                    {completedSession && completedSession.score !== null ? (
                      <div className="mt-4 p-3 rounded-lg bg-green-500/10 border border-green-500/30">
                        <p className="text-green-400 text-sm text-center">
                          ✓ Score: {completedSession.score}/
                          {completedSession.totalPoints}(
                          {(
                            (completedSession.score /
                              completedSession.totalPoints) *
                            100
                          ).toFixed(1)}
                          %)
                        </p>
                      </div>
                    ) : completedSession ? (
                      <div className="mt-4 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30">
                        <p className="text-yellow-400 text-sm text-center">
                          ⏳ Submitted - Awaiting Grade
                        </p>
                      </div>
                    ) : existingSession ? (
                      <button
                        onClick={() =>
                          navigate(`/student/exam/${existingSession._id}`)
                        }
                        className="w-full py-2 rounded-lg bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500/30 transition-colors"
                      >
                        Resume Exam
                      </button>
                    ) : (
                      <button
                        onClick={() => handleStartExam(exam._id)}
                        disabled={!faceStatus?.faceRegistered}
                        className={`w-full py-2 rounded-lg transition-colors ${
                          faceStatus?.faceRegistered
                            ? "bg-gradient-to-r from-electric to-blue-600 text-white hover:shadow-lg hover:shadow-electric/50"
                            : "bg-slate-700 text-slate-500 cursor-not-allowed"
                        }`}
                      >
                        {faceStatus?.faceRegistered
                          ? "Start Exam"
                          : "Register Face First"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Results Section - Graded Exams */}
        {completedSessions.length > 0 && (
          <div>
            <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
              <Award className="w-5 h-5 text-green-400" />
              Your Results & Grades
            </h2>

            <div className="space-y-4">
              {completedSessions.map((session) => {
                const percentage =
                  session.score && session.totalPoints
                    ? (session.score / session.totalPoints) * 100
                    : null;
                const passed =
                  percentage !== null &&
                  percentage >= (session.exam?.passingScore || 60);
                const isGraded =
                  session.score !== null && session.score !== undefined;

                return (
                  <div
                    key={session._id}
                    className="bg-slate-800/50 border border-slate-700 rounded-xl p-6"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-lg font-semibold text-white">
                            {session.exam?.title || "Exam"}
                          </h3>
                          {getStatusBadge(session)}
                        </div>
                        <p className="text-sm text-slate-400">
                          Completed:{" "}
                          {new Date(session.completedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          setExpandedSession(
                            expandedSession === session._id
                              ? null
                              : session._id,
                          )
                        }
                        className="text-blue-400 hover:text-blue-300"
                      >
                        <Eye className="w-5 h-5" />
                      </button>
                    </div>

                    {isGraded ? (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                        <div className="bg-slate-700/30 rounded-lg p-3 text-center">
                          <p className="text-sm text-slate-400">Your Score</p>
                          <p
                            className={`text-2xl font-bold ${getGradeColor(percentage)}`}
                          >
                            {session.score}/{session.totalPoints}
                          </p>
                        </div>
                        <div className="bg-slate-700/30 rounded-lg p-3 text-center">
                          <p className="text-sm text-slate-400">Percentage</p>
                          <p
                            className={`text-2xl font-bold ${getGradeColor(percentage)}`}
                          >
                            {percentage?.toFixed(1)}%
                          </p>
                        </div>
                        <div className="bg-slate-700/30 rounded-lg p-3 text-center">
                          <p className="text-sm text-slate-400">Result</p>
                          <p
                            className={`text-2xl font-bold ${passed ? "text-green-400" : "text-red-400"}`}
                          >
                            {passed ? "PASSED" : "FAILED"}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 text-center mb-4">
                        <p className="text-yellow-400">
                          ⏳ Exam submitted - Awaiting grading from instructor
                        </p>
                      </div>
                    )}

                    {/* Detailed View */}
                    {expandedSession === session._id &&
                      session.answers &&
                      session.answers.length > 0 && (
                        <div className="mt-4 space-y-4 border-t border-slate-700 pt-4">
                          <h4 className="font-semibold text-white">
                            Detailed Answers
                          </h4>
                          {session.answers.map((answer, idx) => {
                            const question = session.exam?.questions?.[idx];
                            return (
                              <div
                                key={idx}
                                className="bg-slate-700/20 rounded-lg p-4"
                              >
                                <div className="flex justify-between items-start mb-2">
                                  <p className="font-medium text-white">
                                    Question {idx + 1}
                                  </p>
                                  {answer.score !== undefined &&
                                    answer.score !== null && (
                                      <span
                                        className={`text-sm font-semibold ${answer.score === question?.points ? "text-green-400" : "text-yellow-400"}`}
                                      >
                                        Score: {answer.score}/
                                        {question?.points || 0}
                                      </span>
                                    )}
                                </div>
                                <p className="text-sm text-slate-300 mb-2">
                                  {question?.text || "Question"}
                                </p>
                                <div className="bg-slate-800 rounded p-2 mb-2">
                                  <p className="text-xs text-slate-400">
                                    Your Answer:
                                  </p>
                                  <p className="text-sm text-white">
                                    {answer.answer || "No answer provided"}
                                  </p>
                                </div>
                                {answer.feedback && (
                                  <div className="bg-blue-500/10 rounded p-2">
                                    <p className="text-xs text-blue-400">
                                      Feedback:
                                    </p>
                                    <p className="text-sm text-slate-300">
                                      {answer.feedback}
                                    </p>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
