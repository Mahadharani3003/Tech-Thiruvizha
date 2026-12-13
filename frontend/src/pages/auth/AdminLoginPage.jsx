import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function AdminLoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { loginAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginAdmin(username.trim(), password);
      showToast('Signed in to SRC Admin Portal.');
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid admin credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-aubergine-900 via-aubergine-800 to-aubergine-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-elevated border-2 border-marigold-500 overflow-hidden">
        <div className="bg-aubergine-800 px-8 py-6 text-white flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-marigold-400">
              <ShieldCheck className="w-4 h-4" /> Restricted Access
            </span>
            <h1 className="text-xl font-extrabold mt-1">SRC Admin Portal</h1>
            <p className="text-xs text-aubergine-200 mt-0.5">TECH THIRUVIZHA 1.0 · Dr. MCET</p>
          </div>
          <img
            src="/assets/srclogo.png"
            alt="SRC Logo"
            className="w-12 h-12 object-contain bg-white rounded-xl p-1"
          />
        </div>

        <div className="p-8">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Admin Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter admin username"
                className="input-field"
                autoComplete="username"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="input-field pl-10"
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-aubergine w-full py-3 mt-2">
              {submitting ? 'Authenticating...' : 'Sign In as SRC Admin'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-ice-silver-200 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-aubergine-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Student Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
