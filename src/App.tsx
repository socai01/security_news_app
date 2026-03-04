import { BrowserRouter as Router, Routes, Route, Link } from "react-router-dom";
import { LayoutDashboard, Settings, Globe, RefreshCw } from "lucide-react";
import Dashboard from "./components/Dashboard";
import SiteManagement from "./components/SiteManagement";
import SettingsPage from "./components/SettingsPage";

export default function App() {
  return (
    <Router>
      <div className="flex h-screen bg-slate-50 text-slate-900 font-sans">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-slate-200 flex flex-col">
          <div className="p-6 border-b border-slate-200">
            <h1 className="text-xl font-bold text-indigo-600 flex items-center gap-2">
              <LayoutDashboard className="w-6 h-6" />
              SecNews Hub
            </h1>
          </div>
          <nav className="flex-1 p-4 space-y-2">
            <Link
              to="/"
              className="flex items-center gap-3 px-4 py-3 text-slate-600 hover:bg-slate-50 hover:text-indigo-600 rounded-xl transition-colors"
            >
              <LayoutDashboard className="w-5 h-5" />
              Dashboard
            </Link>
            <Link
              to="/sites"
              className="flex items-center gap-3 px-4 py-3 text-slate-600 hover:bg-slate-50 hover:text-indigo-600 rounded-xl transition-colors"
            >
              <Globe className="w-5 h-5" />
              Site Management
            </Link>
            <Link
              to="/settings"
              className="flex items-center gap-3 px-4 py-3 text-slate-600 hover:bg-slate-50 hover:text-indigo-600 rounded-xl transition-colors"
            >
              <Settings className="w-5 h-5" />
              Settings
            </Link>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/sites" element={<SiteManagement />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}
