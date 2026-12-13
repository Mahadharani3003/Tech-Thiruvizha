import { useEffect, useState } from 'react';
import { KeyRound, Save, User } from 'lucide-react';
import axiosClient, { getApiErrorMessage } from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function StudentProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [contact, setContact] = useState(profile?.contact_number || '');
  const [savingContact, setSavingContact] = useState(false);

  useEffect(() => {
    setContact(profile?.contact_number || '');
  }, [profile?.contact_number]);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const handleSaveContact = async (e) => {
    e.preventDefault();
    setSavingContact(true);
    try {
      await axiosClient.patch('/auth/profile/', { contact_number: contact });
      await refreshProfile();
      showToast('Contact number updated successfully.');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSavingContact(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast('New password and confirmation do not match.', 'error');
      return;
    }
    setSavingPwd(true);
    try {
      await axiosClient.post('/auth/change-password/', {
        old_password: oldPassword,
        new_password: newPassword,
      });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated successfully.');
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="card-surface p-6">
          <h1 className="text-2xl font-extrabold text-aubergine-900 flex items-center gap-2.5 mb-1">
            <User className="w-6 h-6 text-marigold-600" />
            Student Profile
          </h1>
          <p className="text-xs text-slate-500 mb-6">
            Academic records are controlled by SRC Admin. You may update your contact number and password below.
          </p>

          <form onSubmit={handleSaveContact} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Student Name</label>
              <input type="text" readOnly value={profile?.full_name || ''} className="input-readonly" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Roll Number</label>
              <input type="text" readOnly value={profile?.roll_number || ''} className="input-readonly font-mono" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Department</label>
              <input type="text" readOnly value={profile?.department || ''} className="input-readonly" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Year of Study</label>
              <input type="text" readOnly value={profile?.year_of_study || ''} className="input-readonly" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Contact Number</label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Enter contact number"
                  className="input-field flex-1"
                />
                <button type="submit" disabled={savingContact} className="btn-primary shrink-0">
                  <Save className="w-4 h-4" />
                  {savingContact ? 'Saving...' : 'Update Contact'}
                </button>
              </div>
            </div>
          </form>
        </div>

        <div className="card-surface p-6">
          <h2 className="text-lg font-bold text-aubergine-900 flex items-center gap-2 mb-4">
            <KeyRound className="w-5 h-5 text-aubergine-700" />
            Update Password
          </h2>
          <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Current Password</label>
              <input
                type="password"
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">New Password</label>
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
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Confirm Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <button type="submit" disabled={savingPwd} className="btn-aubergine">
                {savingPwd ? 'Updating...' : 'Change Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}
