import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldAlert } from 'lucide-react';
import axiosClient, { getApiErrorMessage } from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function ForcePasswordChangePage() {
  const { user, refreshProfile, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await axiosClient.post('/auth/change-password/', {
        old_password: oldPassword,
        new_password: newPassword,
      });
      await refreshProfile();
      showToast('Password updated! Welcome to your student dashboard.');
      navigate(user?.role === 'ADMIN' ? '/admin/dashboard' : '/student/home', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not update password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-ice-silver-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-elevated border border-ice-silver-200 overflow-hidden">
        <div className="bg-aubergine-800 px-6 py-5 text-white flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-marigold-500 text-aubergine-900">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Change Default Password</h1>
            <p className="text-xs text-aubergine-200">Required on first login for account security</p>
          </div>
        </div>

        <div className="p-6">
          <div className="p-3.5 rounded-lg bg-marigold-50 border border-marigold-200 text-xs text-aubergine-900 flex items-start gap-2.5 mb-5">
            <ShieldAlert className="w-4 h-4 text-marigold-600 shrink-0 mt-0.5" />
            <span>
              Please replace the default password with a strong personal password (at least 8 characters, not entirely numeric).
            </span>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Current Password
              </label>
              <input
                type="password"
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input-field"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/login', { replace: true });
                }}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="btn-primary flex-1">
                {submitting ? 'Updating...' : 'Save Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
