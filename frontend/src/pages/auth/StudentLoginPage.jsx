import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function StudentLoginPage() {
  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { loginStudent } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await loginStudent(rollNumber.trim().toUpperCase(), password);
      showToast('Welcome to TECH THIRUVIZHA 1.0!');
      if (data.user.must_change_password) {
        navigate('/change-password', { replace: true });
      } else {
        navigate('/student/home', { replace: true });
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid Roll Number or Password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-br from-marigold-200 via-marigold-100 to-ice-silver-100">
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-4xl grid md:grid-cols-5 bg-white rounded-2xl shadow-elevated border-2 border-marigold-400/70 overflow-hidden">
          {/* Brand Panel */}
          <div className="md:col-span-2 bg-aubergine-800 text-white p-7 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-8">
                <img
                  src="/assets/srclogo.png"
                  alt="Student Research Council"
                  className="w-12 h-12 object-contain bg-white rounded-xl p-1"
                />
                <img
                  src="/assets/tt1_logo.png"
                  alt="Tech Thiruvizha 1.0"
                  className="h-12 object-contain bg-white/95 rounded-xl px-2 py-1"
                />
              </div>
              <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-marigold-500 text-aubergine-900 mb-3">
                Student Portal
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight leading-snug">
                TECH THIRUVIZHA 1.0
              </h1>
              <p className="text-xs text-marigold-400 font-semibold mt-1">
                By Student Research Council · Dr. MCET
              </p>
              <p className="text-sm text-aubergine-100 mt-5 leading-relaxed">
                "Every Achievement Counts. Every Effort Matters."
              </p>
            </div>

            <div className="mt-8 pt-5 border-t border-aubergine-700 space-y-2 text-xs text-aubergine-200">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-marigold-400 shrink-0" />
                <span>Log in using your official Roll Number</span>
              </div>
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-marigold-400 shrink-0" />
                <span>First-time login prompts a password update</span>
              </div>
            </div>
          </div>

          {/* Form Panel */}
          <div className="md:col-span-3 p-7 sm:p-10 flex flex-col justify-center">
            <h2 className="text-xl font-bold text-aubergine-900">Student Sign In</h2>
            <p className="text-sm text-slate-500 mt-1">
              Enter your institutional Roll Number and password to access your achievement scoreboard.
            </p>

            {error && (
              <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Roll Number
                </label>
                <input
                  type="text"
                  required
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                  placeholder="e.g., 727624BIT051"
                  className="input-field font-mono uppercase"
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
                    placeholder="Enter your password"
                    className="input-field pl-10"
                    autoComplete="current-password"
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3 mt-2">
                {submitting ? 'Signing In...' : 'Sign In to Student Portal'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-7 pt-5 border-t border-ice-silver-200 flex items-center justify-between text-xs">
              <span className="text-slate-500">SRC Administrator?</span>
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1.5 font-semibold text-aubergine-800 hover:text-marigold-600 transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                Admin Login Portal
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
