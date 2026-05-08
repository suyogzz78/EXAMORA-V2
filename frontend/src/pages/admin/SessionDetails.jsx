import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { sessionAPI, proctoringAPI } from '../../api/services';
import { ArrowLeft, AlertTriangle, Clock, User, FileText, Eye, CheckCircle, XCircle, Save, Plus } from 'lucide-react';

export default function SessionDetails() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [violations, setViolations] = useState([]);
  const [gradingMode, setGradingMode] = useState(false);
  const [marks, setMarks] = useState({});
  const [feedback, setFeedback] = useState({});
  const [totalScore, setTotalScore] = useState(0);
  const [maxScore, setMaxScore] = useState(0);

  useEffect(() => {
    fetchSessionDetails();
  }, [sessionId]);

  const fetchSessionDetails = async () => {
    try {
      const [sessionRes, violationsRes] = await Promise.all([
        sessionAPI.getById(sessionId),
        proctoringAPI.getViolations(sessionId)
      ]);
      
      const sessionData = sessionRes.data.session;
      setSession(sessionData);
      setViolations(violationsRes.data.violations || []);
      
      // Calculate max score from exam questions
      if (sessionData.exam?.questions) {
        const max = sessionData.exam.questions.reduce((sum, q) => sum + (q.points || 0), 0);
        setMaxScore(max);
      }
      
      // Initialize marks if session has existing score
      if (sessionData.score !== null && sessionData.answers) {
        const savedMarks = {};
        sessionData.answers.forEach((answer, index) => {
          if (answer.score !== undefined) {
            savedMarks[index] = answer.score;
          }
        });
        setMarks(savedMarks);
        setTotalScore(sessionData.score || 0);
      }
      
    } catch (err) {
      console.error('Failed to fetch session details:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkChange = (questionIndex, value) => {
    const newMarks = { ...marks, [questionIndex]: parseInt(value) || 0 };
    setMarks(newMarks);
    
    // Calculate new total
    const newTotal = Object.values(newMarks).reduce((sum, mark) => sum + mark, 0);
    setTotalScore(newTotal);
  };

  const handleFeedbackChange = (questionIndex, value) => {
    setFeedback({ ...feedback, [questionIndex]: value });
  };

const handleSaveGrades = async () => {
  try {
    // Calculate percentage
    const percentage = (totalScore / maxScore) * 100;
    const passed = percentage >= (session.exam?.passingScore || 60);
    
    // Prepare answers with scores and feedback
    const updatedAnswers = session.answers.map((answer, index) => ({
      ...answer,
      score: marks[index] || 0,
      feedback: feedback[index] || ''
    }));
    
    // Prepare grade data for backend
    const gradeData = {
      answers: updatedAnswers,
      score: totalScore,
      totalPoints: maxScore,
      percentage: percentage,
      passed: passed
    };
    
    console.log('Saving grades to database:', gradeData);
    
    // Save to database
    const response = await sessionAPI.updateGrades(sessionId, gradeData);
    
    if (response.data.success) {
      // Update local state with saved data
      setSession(response.data.session);
      setGradingMode(false);
      alert(`✅ Grades saved successfully!\nTotal: ${totalScore}/${maxScore} (${percentage.toFixed(1)}%)\nResult: ${passed ? 'PASSED' : 'FAILED'}`);
      
      // Refresh session details
      await fetchSessionDetails();
    } else {
      throw new Error('Failed to save grades');
    }
    
  } catch (err) {
    console.error('Failed to save grades:', err);
    alert('Error saving grades to database: ' + (err.response?.data?.message || err.message));
  }
};

  const getViolationSeverityColor = (severity) => {
    switch(severity) {
      case 'high': return 'text-red-400 bg-red-500/20';
      case 'medium': return 'text-yellow-400 bg-yellow-500/20';
      case 'low': return 'text-blue-400 bg-blue-500/20';
      default: return 'text-gray-400 bg-gray-500/20';
    }
  };

  const getQuestionTypeIcon = (type) => {
    switch(type) {
      case 'multiple-choice': return <CheckCircle className="w-4 h-4 text-green-400" />;
      case 'coding': return <FileText className="w-4 h-4 text-blue-400" />;
      default: return <FileText className="w-4 h-4 text-gray-400" />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 to-slate-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading session details...</div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 to-slate-900 flex items-center justify-center">
        <div className="text-white text-xl">Session not found</div>
      </div>
    );
  }

  const percentage = session.score && maxScore ? (session.score / maxScore) * 100 : 0;
  const passed = percentage >= (session.exam?.passingScore || 60);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 to-slate-900">
      <div className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/admin/dashboard')}
              className="p-2 rounded-lg bg-slate-800 text-white hover:bg-slate-700"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-3xl font-bold text-white">Session Details</h1>
          </div>
          
          {!gradingMode && session.status === 'completed' && (
            <button
              onClick={() => setGradingMode(true)}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-electric to-blue-600 text-white font-semibold flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Grade Exam
            </button>
          )}
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-slate-400 text-sm">Total Score</p>
                <p className="text-2xl font-bold text-white">
                  {session.score !== null ? `${session.score}/${maxScore}` : 'Not graded'}
                </p>
              </div>
              {session.score !== null && (
                <div className={`px-3 py-1 rounded-full text-sm font-semibold ${passed ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                  {passed ? 'PASSED' : 'FAILED'}
                </div>
              )}
            </div>
          </div>
          
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4">
            <p className="text-slate-400 text-sm">Percentage</p>
            <p className="text-2xl font-bold text-white">
              {session.score !== null ? `${percentage.toFixed(1)}%` : 'N/A'}
            </p>
          </div>
          
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4">
            <p className="text-slate-400 text-sm">Passing Score</p>
            <p className="text-2xl font-bold text-white">{session.exam?.passingScore || 60}%</p>
          </div>
          
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4">
            <p className="text-slate-400 text-sm">Violations</p>
            <p className="text-2xl font-bold text-yellow-400">{violations.length}</p>
          </div>
        </div>

        {/* Student & Exam Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
            <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-blue-400" />
              Student Information
            </h2>
            <div className="space-y-2">
              <p className="text-slate-300"><span className="font-semibold">Name:</span> {session.student?.name || 'N/A'}</p>
              <p className="text-slate-300"><span className="font-semibold">Email:</span> {session.student?.email || 'N/A'}</p>
              <p className="text-slate-300"><span className="font-semibold">Face Registered:</span> {session.student?.faceRegisteredAt ? 'Yes' : 'No'}</p>
            </div>
          </div>

          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
            <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-green-400" />
              Exam Information
            </h2>
            <div className="space-y-2">
              <p className="text-slate-300"><span className="font-semibold">Exam:</span> {session.exam?.title || 'N/A'}</p>
              <p className="text-slate-300"><span className="font-semibold">Type:</span> {session.exam?.type || 'N/A'}</p>
              <p className="text-slate-300"><span className="font-semibold">Status:</span> 
                <span className={`ml-2 px-2 py-1 rounded-full text-xs font-semibold ${
                  session.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                  session.status === 'in_progress' ? 'bg-blue-500/20 text-blue-400' :
                  session.status === 'flagged' ? 'bg-red-500/20 text-red-400' :
                  'bg-gray-500/20 text-gray-400'
                }`}>
                  {session.status}
                </span>
              </p>
              <p className="text-slate-300"><span className="font-semibold">Started:</span> {new Date(session.startedAt).toLocaleString()}</p>
              {session.completedAt && (
                <p className="text-slate-300"><span className="font-semibold">Completed:</span> {new Date(session.completedAt).toLocaleString()}</p>
              )}
            </div>
          </div>
        </div>

        {/* Questions and Answers with Grading */}
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 mb-6">
          <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-purple-400" />
            Questions & Answers
          </h2>
          
          {session.answers && session.answers.length > 0 ? (
            <div className="space-y-6">
              {session.answers.map((answer, index) => {
                const question = session.exam?.questions?.[index];
                const isMultipleChoice = question?.type === 'multiple-choice';
                const isAutoGradable = isMultipleChoice;
                const studentAnswer = answer.answer;
                const correctAnswer = isMultipleChoice ? 
                  question.options?.find(opt => opt.id === question.correctOption)?.text : 
                  null;
                const isCorrect = isMultipleChoice && studentAnswer === String(question.correctOption);
                
                return (
                  <div key={index} className="bg-slate-700/30 rounded-lg p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-2">
                        {getQuestionTypeIcon(question?.type)}
                        <h3 className="text-lg font-semibold text-white">Question {index + 1}</h3>
                        {question?.points && (
                          <span className="text-sm text-slate-400">({question.points} points)</span>
                        )}
                      </div>
                      {isAutoGradable && !gradingMode && (
                        <div className="flex items-center gap-2">
                          {isCorrect ? (
                            <CheckCircle className="w-5 h-5 text-green-400" />
                          ) : (
                            <XCircle className="w-5 h-5 text-red-400" />
                          )}
                          <span className="text-sm text-slate-300">
                            {isCorrect ? 'Correct' : 'Incorrect'}
                          </span>
                        </div>
                      )}
                    </div>
                    
                    <p className="text-white mb-3">{question?.text || 'Question text not available'}</p>
                    
                    {/* Student Answer */}
                    <div className="mb-3">
                      <p className="text-sm font-semibold text-slate-300 mb-1">Student's Answer:</p>
                      <div className="bg-slate-800 rounded-lg p-3">
                        <p className="text-slate-200">{studentAnswer || 'No answer provided'}</p>
                      </div>
                    </div>
                    
                    {/* Correct Answer for Multiple Choice */}
                    {isMultipleChoice && correctAnswer && (
                      <div className="mb-3">
                        <p className="text-sm font-semibold text-green-400 mb-1">Correct Answer:</p>
                        <div className="bg-green-500/10 rounded-lg p-3 border border-green-500/30">
                          <p className="text-green-300">{correctAnswer}</p>
                        </div>
                      </div>
                    )}
                    
                    {/* Grading Input */}
                    {gradingMode && (
                      <div className="mt-3 space-y-3">
                        <div className="flex items-center gap-4">
                          <label className="text-sm font-semibold text-slate-300">Marks Awarded:</label>
                          <input
                            type="number"
                            min="0"
                            max={question?.points || 10}
                            value={marks[index] || answer.score || 0}
                            onChange={(e) => handleMarkChange(index, e.target.value)}
                            className="w-24 px-3 py-1 rounded-lg bg-slate-700 border border-slate-600 text-white"
                          />
                          <span className="text-slate-400">/ {question?.points || 10}</span>
                        </div>
                        
                        <div>
                          <label className="text-sm font-semibold text-slate-300 mb-1 block">Feedback (Optional):</label>
                          <textarea
                            value={feedback[index] || answer.feedback || ''}
                            onChange={(e) => handleFeedbackChange(index, e.target.value)}
                            rows="2"
                            placeholder="Add feedback for the student..."
                            className="w-full px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-white text-sm"
                          />
                        </div>
                      </div>
                    )}
                    
                    {/* Display Feedback if exists */}
                    {!gradingMode && answer.feedback && (
                      <div className="mt-3 bg-blue-500/10 rounded-lg p-3 border border-blue-500/30">
                        <p className="text-sm font-semibold text-blue-400 mb-1">Feedback:</p>
                        <p className="text-slate-300 text-sm">{answer.feedback}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-slate-400 text-center py-8">No answers submitted for this session</p>
          )}
        </div>

        {/* Violations Section */}
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 mb-6">
          <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-yellow-400" />
            Proctoring Violations ({violations.length})
          </h2>
          
          {violations.length === 0 ? (
            <p className="text-slate-400 text-center py-8">No violations recorded for this session</p>
          ) : (
            <div className="space-y-3">
              {violations.map((violation, index) => (
                <div key={index} className="bg-slate-700/30 rounded-lg p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getViolationSeverityColor(violation.severity)}`}>
                        {violation.severity.toUpperCase()}
                      </span>
                      <span className="text-white font-semibold">{violation.type.replace(/_/g, ' ').toUpperCase()}</span>
                    </div>
                    <span className="text-sm text-slate-400">
                      {new Date(violation.timestamp).toLocaleString()}
                    </span>
                  </div>
                  {violation.metadata && Object.keys(violation.metadata).length > 0 && (
                    <div className="mt-2 text-sm text-slate-400">
                      <pre className="text-xs">{JSON.stringify(violation.metadata, null, 2)}</pre>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Grading Actions */}
        {gradingMode && (
          <div className="flex justify-end gap-4">
            <button
              onClick={() => setGradingMode(false)}
              className="px-6 py-2 rounded-lg bg-slate-700 text-white font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveGrades}
              className="px-6 py-2 rounded-lg bg-gradient-to-r from-electric to-blue-600 text-white font-semibold flex items-center gap-2"
            >
              <Save className="w-4 h-4" /> Save Grades
            </button>
          </div>
        )}

        {/* Summary after grading */}
        {!gradingMode && session.score !== null && (
          <div className={`mt-6 p-4 rounded-xl ${passed ? 'bg-green-500/20 border border-green-500/30' : 'bg-red-500/20 border border-red-500/30'}`}>
            <div className="flex justify-between items-center">
              <div>
                <p className="text-white font-semibold">Final Result</p>
                <p className="text-2xl font-bold text-white">{session.score}/{maxScore} ({percentage.toFixed(1)}%)</p>
              </div>
              <div className={`text-xl font-bold ${passed ? 'text-green-400' : 'text-red-400'}`}>
                {passed ? 'PASSED' : 'FAILED'}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}