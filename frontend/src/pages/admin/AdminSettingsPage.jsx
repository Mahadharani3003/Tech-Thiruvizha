import { useEffect, useState } from 'react';
import { Archive, Calendar, CheckCircle2, History, Plus, Save, Settings } from 'lucide-react';
import axiosClient, { getApiErrorMessage } from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import LoadingSpinner from '../../components/LoadingSpinner';
import Modal from '../../components/Modal';
import { useToast } from '../../context/ToastContext';

export default function AdminSettingsPage() {
  const { showToast } = useToast();
  const [semesters, setSemesters] = useState([]);
  const [settings, setSettings] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [semModalOpen, setSemModalOpen] = useState(false);
  const [newSem, setNewSem] = useState({
    name: '',
    code: '',
    start_date: '',
    end_date: '',
    submission_deadline: '',
    is_active: false,
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [semRes, setRes, logRes] = await Promise.all([
        axiosClient.get('/admin/semesters/'),
        axiosClient.get('/admin/settings/'),
        axiosClient.get('/admin/audit-logs/'),
      ]);
      setSemesters(semRes.data || []);
      setSettings(setRes.data);
      setAuditLogs(logRes.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateSemester = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/admin/semesters/', newSem);
      showToast('Semester created successfully.');
      setSemModalOpen(false);
      setNewSem({ name: '', code: '', start_date: '', end_date: '', submission_deadline: '', is_active: false });
      loadAll();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleActivateSem = async (sem) => {
    try {
      await axiosClient.post(`/admin/semesters/${sem.id}/activate/`);
      showToast(`Activated "${sem.name}".`);
      loadAll();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleArchiveSem = async (sem) => {
    if (!window.confirm(`Archive "${sem.name}"? Historical records remain preserved.`)) return;
    try {
      await axiosClient.post(`/admin/semesters/${sem.id}/archive/`);
      showToast(`Archived "${sem.name}".`);
      loadAll();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.patch('/admin/settings/', settings);
      showToast('Administrative settings saved.');
      loadAll();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <LoadingSpinner label="Loading settings & semester configuration..." />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-aubergine-900 flex items-center gap-2">
            <Settings className="w-6 h-6 text-marigold-600" />
            Semester & Administrative Settings
          </h1>
          <p className="text-sm text-slate-600">
            Configure active semester windows, submission deadlines, verification controls, and review audit logs.
          </p>
        </div>

        {/* Semester Management */}
        <section className="card-surface overflow-hidden">
          <div className="px-6 py-4 border-b border-ice-silver-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-aubergine-800" />
              <h2 className="text-base font-bold text-aubergine-900">Semester Configuration</h2>
            </div>
            <button onClick={() => setSemModalOpen(true)} className="btn-primary py-2 text-xs">
              <Plus className="w-4 h-4" /> New Semester
            </button>
          </div>

          <div className="divide-y divide-ice-silver-100">
            {semesters.map((sem) => (
              <div key={sem.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-aubergine-900">{sem.name}</span>
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-ice-silver-100 text-slate-700">{sem.code}</span>
                    {sem.is_active && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                        Active
                      </span>
                    )}
                    {sem.is_archived && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-200 text-slate-700">
                        Archived
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Duration: <strong>{sem.start_date}</strong> to <strong>{sem.end_date}</strong> · Submission Deadline:{' '}
                    <strong>{sem.submission_deadline || 'None'}</strong>
                  </div>
                </div>
                <div className="flex gap-2">
                  {!sem.is_active && (
                    <button onClick={() => handleActivateSem(sem)} className="btn-aubergine py-1.5 px-3 text-xs">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Activate
                    </button>
                  )}
                  {!sem.is_archived && (
                    <button onClick={() => handleArchiveSem(sem)} className="btn-secondary py-1.5 px-3 text-xs">
                      <Archive className="w-3.5 h-3.5" /> Archive
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Platform Settings */}
        {settings && (
          <section className="card-surface p-6">
            <h2 className="text-base font-bold text-aubergine-900 mb-4">Platform Verification & Upload Controls</h2>
            <form onSubmit={handleSaveSettings} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Institution Name</label>
                <input
                  type="text"
                  value={settings.institution_name}
                  onChange={(e) => setSettings((p) => ({ ...p, institution_name: e.target.value }))}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Max Upload Size (MB)</label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={settings.max_upload_size_mb}
                  onChange={(e) => setSettings((p) => ({ ...p, max_upload_size_mb: Number(e.target.value) }))}
                  className="input-field"
                />
              </div>
              <div className="sm:col-span-2 flex flex-col sm:flex-row gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.require_strict_geotag_exif}
                    onChange={(e) => setSettings((p) => ({ ...p, require_strict_geotag_exif: e.target.checked }))}
                  />
                  <span>Require verifiable EXIF GPS metadata on offline geotagged photos</span>
                </label>
                <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.allow_student_submissions}
                    onChange={(e) => setSettings((p) => ({ ...p, allow_student_submissions: e.target.checked }))}
                  />
                  <span>Accept student achievement submissions</span>
                </label>
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button type="submit" className="btn-primary">
                  <Save className="w-4 h-4" /> Save Settings
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Recent Audit Logs */}
        <section className="card-surface overflow-hidden">
          <div className="px-6 py-4 border-b border-ice-silver-200 flex items-center gap-2">
            <History className="w-5 h-5 text-aubergine-800" />
            <h2 className="text-base font-bold text-aubergine-900">Administrative Audit Trail (Latest 100)</h2>
          </div>
          <div className="max-h-96 overflow-y-auto divide-y divide-ice-silver-100 text-xs">
            {auditLogs.map((log) => (
              <div key={log.id} className="px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-aubergine-800">{log.action}</span>{' '}
                  <span className="text-slate-600">— {log.description}</span>
                </div>
                <span className="text-slate-400 shrink-0">
                  {log.actor_username} · {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Create Semester Modal */}
      <Modal isOpen={semModalOpen} onClose={() => setSemModalOpen(false)} title="Create Semester" maxWidth="max-w-lg">
        <form onSubmit={handleCreateSemester} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">Semester Name *</label>
              <input
                type="text"
                required
                placeholder="e.g., Academic Semester 2026–2027 (Even)"
                value={newSem.name}
                onChange={(e) => setNewSem((p) => ({ ...p, name: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Semester Code *</label>
              <input
                type="text"
                required
                placeholder="e.g., SEM-2027-EVEN"
                value={newSem.code}
                onChange={(e) => setNewSem((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                className="input-field font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Submission Deadline</label>
              <input
                type="date"
                value={newSem.submission_deadline}
                onChange={(e) => setNewSem((p) => ({ ...p, submission_deadline: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Start Date *</label>
              <input
                type="date"
                required
                value={newSem.start_date}
                onChange={(e) => setNewSem((p) => ({ ...p, start_date: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">End Date *</label>
              <input
                type="date"
                required
                value={newSem.end_date}
                onChange={(e) => setNewSem((p) => ({ ...p, end_date: e.target.value }))}
                className="input-field"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={newSem.is_active}
                  onChange={(e) => setNewSem((p) => ({ ...p, is_active: e.target.checked }))}
                />
                <span>Set as Active Semester immediately</span>
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSemModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Create Semester
            </button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
