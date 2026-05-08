import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";

export function Header({ adminName, adminEmail }) {
  const navigate = useNavigate();
  const { logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="bg-white border-b border-[#e5e7eb] px-6 py-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#101828]">Admin Dashboard</h1>
          <p className="text-sm text-[#667085]">Welcome back, {adminName}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-semibold text-[#101828]">{adminName}</p>
            <p className="text-xs text-[#667085]">{adminEmail}</p>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 rounded-lg hover:bg-[#f3f4f6] transition-colors"
          >
            <LogOut className="h-5 w-5 text-[#667085]" />
          </button>
        </div>
      </div>
    </header>
  );
}