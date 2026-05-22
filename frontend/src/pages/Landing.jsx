import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

import {
  Eye,
  Shield,
  Rocket,
  ArrowRight,
  Camera,
  Activity,
  Database,
} from "lucide-react";

export default function Landing() {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const features = [
    {
      icon: Camera,
      title: "Face Recognition",
      desc: "KNN-powered identity verification with 128-dim face descriptors",
      iconColor: "text-indigo-400",
    },
    {
      icon: Shield,
      title: "Secure and Private",
      desc: "End-to-end encrypted sessions with bank-grade security",
      iconColor: "text-blue-400",
    },
    {
      icon: Activity,
      title: "Real-Time Detection",
      desc: "Instant alerts for head pose, gaze, and gadget detection",
      iconColor: "text-emerald-400",
    },
    {
      icon: Database,
      title: "Detailed Analytics",
      desc: "Complete exam reports with violation timeline and insights",
      iconColor: "text-purple-400",
    },
  ];

  const stats = [
    { value: "99.9%", label: "Detection Accuracy" },
    { value: "Less than 1s", label: "Real-time Response" },
    { value: "24/7", label: "Monitoring" },
  ];

  const trustItems = [
    "University of Tech",
    "Global Learning",
    "EduPro Academy",
    "SkillBridge",
  ];

  return (
    <div className="min-h-screen bg-[#0a0a0f]">
      {/* Gradient orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-96 h-96 bg-indigo-600 rounded-full mix-blend-screen filter blur-3xl opacity-10" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-blue-600 rounded-full mix-blend-screen filter blur-3xl opacity-10" />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-6 py-5 max-w-7xl mx-auto">
        <div
          className="flex items-center gap-3 cursor-pointer group"
          onClick={() => navigate("/")}
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-transform">
            <Eye className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Examora
          </h1>
        </div>

        <div className="flex gap-3">
          {user ? (
            <button
              onClick={() =>
                navigate(
                  user.role === "admin" ? "/admin/dashboard" : "/student/dashboard"
                )
              }
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-600 text-white font-semibold hover:shadow-lg hover:shadow-indigo-500/30 transition-all"
            >
              Dashboard
            </button>
          ) : (
            <>
              <button
                onClick={() => navigate("/login")}
                className="px-5 py-2.5 rounded-xl text-gray-400 font-semibold hover:text-white hover:bg-white/5 transition-all"
              >
                Sign In
              </button>
              <button
                onClick={() => navigate("/register")}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-600 text-white font-semibold hover:shadow-lg hover:shadow-indigo-500/30 transition-all"
              >
                Get Started
              </button>
            </>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 px-6 py-20 max-w-7xl mx-auto">
        <div className="text-center max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 mb-6">
            <Rocket className="w-4 h-4 text-indigo-400" />
            <span className="text-sm text-indigo-300 font-medium">
              AI-Powered Proctoring Platform
            </span>
          </div>

          <h1 className="text-5xl md:text-7xl font-bold mb-6 tracking-tight">
            <span className="bg-gradient-to-r from-white via-gray-200 to-gray-300 bg-clip-text text-transparent">
              Secure Online Exams
            </span>
            <br />
            <span className="text-3xl md:text-5xl text-indigo-400 mt-3 block">
              with AI Proctoring
            </span>
          </h1>

          <p className="text-lg md:text-xl text-gray-400 max-w-2xl mx-auto mb-10">
            Advanced KNN face verification technology that detects cheating
            instantly. Fair, secure, and accessible for students worldwide.
          </p>

          {!user && (
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={() => navigate("/register")}
                className="px-8 py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-600 text-white font-semibold text-lg hover:shadow-xl hover:shadow-indigo-500/30 transition-all flex items-center justify-center gap-2 group"
              >
                Get Started Free
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
              <button
                onClick={() => navigate("/login")}
                className="px-8 py-3.5 rounded-xl bg-[#1a1a1f] border border-gray-800 text-white font-semibold text-lg hover:bg-[#22222a] transition-all"
              >
                Sign In
              </button>
            </div>
          )}

          {/* Stats */}
          <div className="flex flex-wrap justify-center gap-8 md:gap-12 mt-16">
            {stats.map((stat, idx) => (
              <div key={idx} className="text-center">
                <p className="text-3xl md:text-4xl font-bold text-white">
                  {stat.value}
                </p>
                <p className="text-sm text-gray-500 mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mt-28">
          {features.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <div
                key={idx}
                className="group p-6 rounded-2xl bg-[#111115] border border-gray-800 hover:border-indigo-500/50 transition-all duration-300 hover:-translate-y-1"
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500/20 to-blue-600/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Icon className={`w-6 h-6 ${feature.iconColor}`} />
                </div>
                <h3 className="font-semibold text-lg text-white mb-2">
                  {feature.title}
                </h3>
                <p className="text-sm text-gray-500 leading-relaxed">
                  {feature.desc}
                </p>
              </div>
            );
          })}
        </div>

        {/* Trust Section */}
        <div className="mt-28 text-center">
          <p className="text-sm text-gray-500 uppercase tracking-wider mb-8">
            Trusted by institutions worldwide
          </p>
          <div className="flex flex-wrap justify-center gap-8 md:gap-12 opacity-50">
            {trustItems.map((item, idx) => (
              <span key={idx} className="text-gray-400 text-lg font-light">
                {item}
              </span>
            ))}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-gray-800 py-8 mt-16">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-gray-600">
          <p>© 2024 Examora. All rights reserved.</p>
          <div className="flex gap-6">
            <a href="#" className="hover:text-gray-300 transition-colors">
              Privacy Policy
            </a>
            <a href="#" className="hover:text-gray-300 transition-colors">
              Terms of Service
            </a>
            <a href="#" className="hover:text-gray-300 transition-colors">
              Contact
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}