import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CheckSquare,
  ClipboardList,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

const STUDENT_LINKS = [
  { to: '/student/home', label: 'Home', icon: Home },
  { to: '/student/scoreboard', label: 'My Scoreboard', icon: ClipboardList },
  { to: '/student/points', label: 'Points Allocation', icon: Award },
  { to: '/student/guidelines', label: 'Guidelines', icon: BookOpen },
  { to: '/student/profile', label: 'Profile', icon: User },
];

const ADMIN_LINKS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/students', label: 'Student Management', icon: Users },
  { to: '/admin/verifications', label: 'Verification Requests', icon: CheckSquare },
  { to: '/admin/points', label: 'Points Allocation', icon: Award },
  { to: '/admin/leaderboards', label: 'Leaderboards', icon: Trophy },
  { to: '/admin/guidelines', label: 'Guidelines Management', icon: BookOpen },
  { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export default function Navbar() {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const isAdmin = user?.role === 'ADMIN';
  const links = isAdmin ? ADMIN_LINKS : STUDENT_LINKS;

  const fetchNotifications = async () => {
    try {
      const res = await axiosClient.get('/notifications/');
      setNotifications(res.data.results || []);
      setUnreadCount(res.data.unread_count || 0);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    if (user && !user.must_change_password) {
      fetchNotifications();
    }
  }, [user]);

  const markAllRead = async () => {
    try {
      await axiosClient.post('/notifications/', {});
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // silent
    }
  };

  const handleLogout = async () => {
    const target = isAdmin ? '/admin/login' : '/login';
    await logout();
    navigate(target, { replace: true });
  };

  return (
    <header className="sticky top-0 z-40 bg-aubergine-800 text-white shadow-elevated border-b-4 border-marigold-500">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Brand */}
          <div
            onClick={() => navigate(isAdmin ? '/admin/dashboard' : '/student/home')}
            className="flex items-center gap-3 cursor-pointer shrink-0"
          >
            <img
              src="/assets/srclogo.png"
              alt="SRC Logo"
              className="w-9 h-9 object-contain bg-white/95 rounded-lg p-0.5 shadow-sm"
            />
            <div className="leading-tight">
              <div className="text-sm font-extrabold tracking-wide text-white flex items-center gap-1.5">
                TECH THIRUVIZHA <span className="text-marigold-400">1.0</span>
              </div>
              <div className="text-[11px] text-aubergine-200 font-medium hidden sm:block">
                {isAdmin ? 'SRC Admin Portal' : 'Student Portal · Dr. MCET'}
              </div>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-1 overflow-x-auto">
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-marigold-500 text-aubergine-900 shadow-sm'
                        : 'text-aubergine-100 hover:bg-aubergine-700/80 hover:text-white'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o);
                  if (!notifOpen) fetchNotifications();
                }}
                className="relative p-2 rounded-lg text-aubergine-100 hover:bg-aubergine-700 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-marigold-500 text-aubergine-900 text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white text-slate-800 rounded-xl shadow-elevated border border-ice-silver-200 overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 bg-ice-silver-50 border-b border-ice-silver-200">
                    <span className="text-xs font-bold uppercase tracking-wider text-aubergine-800">
                      Notifications
                    </span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="text-xs font-semibold text-aubergine-700 hover:text-marigold-600"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-ice-silver-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">No notifications yet.</div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className={`p-3.5 text-xs ${n.is_read ? 'bg-white' : 'bg-marigold-50/50'}`}>
                          <div className="font-semibold text-aubergine-900">{n.title}</div>
                          <p className="text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden md:flex flex-col items-end text-right mr-1">
              <span className="text-xs font-semibold text-white leading-tight">
                {profile?.full_name || user?.username}
              </span>
              <span className="text-[11px] text-marigold-400 font-medium">
                {isAdmin ? 'SRC Admin' : profile?.roll_number}
              </span>
            </div>

            <button
              onClick={handleLogout}
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-aubergine-700 hover:bg-rose-600 text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>

            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="xl:hidden p-2 rounded-lg text-aubergine-100 hover:bg-aubergine-700"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Tablet/Mobile Navigation Drawer */}
        {mobileOpen && (
          <div className="xl:hidden pb-4 pt-2 border-t border-aubergine-700 space-y-1">
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-marigold-500 text-aubergine-900'
                        : 'text-aubergine-100 hover:bg-aubergine-700'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </NavLink>
              );
            })}
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold text-rose-200 hover:bg-rose-700/60"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
