import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { Eye, Shield, Zap, BarChart3 } from 'lucide-react';

export default function Landing() {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-850 text-white overflow-hidden">
      {/* Animated background */}
      <div className="fixed inset-0 -z-10 opacity-20">
        <div className="absolute top-20 left-20 w-96 h-96 bg-electric rounded-full mix-blend-multiply filter blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 right-20 w-96 h-96 bg-blue-600 rounded-full mix-blend-multiply filter blur-3xl animate-pulse" style={{animationDelay: '2s'}} />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 py-6 border-b border-slate-800/50 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-electric to-blue-700 flex items-center justify-center">
            <Eye className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-syne font-bold">Examora</h1>
        </div>

        <div className="flex gap-3">
          {user ? (
            <>
              <button
                onClick={() => navigate(user.role === 'admin' ? '/admin/dashboard' : '/student/dashboard')}
                className="px-6 py-2.5 rounded-lg bg-electric text-white font-semibold hover:bg-blue-600 transition-colors"
              >
                Dashboard
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => navigate('/login')}
                className="px-6 py-2.5 rounded-lg text-white font-semibold hover:bg-slate-800 transition-colors"
              >
                Sign In
              </button>
              <button
                onClick={() => navigate('/register')}
                className="px-6 py-2.5 rounded-lg bg-electric text-white font-semibold hover:bg-blue-600 transition-colors"
              >
                Get Started
              </button>
            </>
          )}
        </div>
      </header>

      {/* Hero */}
      <main className="relative z-10 px-6 py-20 max-w-7xl mx-auto">
        <div className="text-center mb-16 animate-slide-up">
          <h2 className="text-6xl font-syne font-bold mb-4 bg-gradient-to-r from-electric via-blue-400 to-blue-600 bg-clip-text text-transparent">
            Secure Online Exams
          </h2>
          <p className="text-xl text-slate-300 max-w-2xl mx-auto mb-8">
            AI-powered proctoring with KNN face verification. Detect cheating instantly. Fair for all.
          </p>
          {!user && (
            <button
              onClick={() => navigate('/register')}
              className="px-8 py-3.5 rounded-lg bg-gradient-to-r from-electric to-blue-600 text-white font-semibold text-lg hover:shadow-lg hover:shadow-electric/50 transition-all"
            >
              Start Proctoring Now
            </button>
          )}
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mt-20">
          {[
            { icon: Eye, title: 'Face Recognition', desc: 'KNN-powered identity verification' },
            { icon: Shield, title: 'Secure & Private', desc: 'End-to-end encrypted sessions' },
            { icon: Zap, title: 'Real-Time Detection', desc: 'Instant violation alerts' },
            { icon: BarChart3, title: 'Detailed Reports', desc: 'Complete exam analytics' },
          ].map((feature, i) => (
            <div
              key={i}
              className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50 hover:border-electric/50 transition-all hover:-translate-y-1"
            >
              <feature.icon className="w-8 h-8 text-electric mb-4" />
              <h3 className="font-semibold text-lg mb-2">{feature.title}</h3>
              <p className="text-sm text-slate-400">{feature.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
