import { useCallback, useEffect, useState } from 'react';
import { Award, Edit3, Eye, Plus, Trash2 } from 'lucide-react';
import axiosClient, { getApiErrorMessage } from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import SubmissionDetailModal from './SubmissionDetailModal';
import SubmissionFormModal from './SubmissionFormModal';

export default function StudentScoreboardPage() {
  const { profile, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [submissions, setSubmissions] = useState([]);
  const [totalPoints, setTotalPoints] = useState(0);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingSubmission, setEditingSubmission] = useState(null);
  const [viewingSubmission, setViewingSubmission] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const [subRes, catRes] = await Promise.all([
        axiosClient.get('/student/submissions/'),
        axiosClient.get('/scoring/categories/'),
      ]);
      setSubmissions(subRes.data.results || []);
      setTotalPoints(subRes.data.total_approved_points || 0);
      setCategories(catRes.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleWithdraw = async (sub) => {
    if (!window.confirm(`Withdraw pending submission "${sub.event_name}" (${sub.submission_uid})?`)) return;
    try {
      await axiosClient.delete(`/student/submissions/${sub.id}/`);
      showToast('Submission withdrawn.');
      fetchData();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <LoadingSpinner label="Loading your scoreboard..." />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Personal Details & Total Approved Points */}
        <section className="card-marigold p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 flex-1">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-aubergine-800 text-marigold-400">
                  {profile?.roll_number}
                </span>
                <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-marigold-400 text-aubergine-900">
                  {profile?.year_of_study}
                </span>
              </div>
              <h1 className="text-2xl font-extrabold text-aubergine-900">{profile?.full_name}</h1>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-700">
                <div>
                  <span className="font-bold uppercase text-aubergine-700 block">Department</span>
                  <span className="font-bold text-aubergine-900">{profile?.department}</span>
                </div>
                <div>
                  <span className="font-bold uppercase text-aubergine-700 block">Contact Number</span>
                  <span className="font-bold text-aubergine-900">{profile?.contact_number || 'Not updated'}</span>
                </div>
                <div>
                  <span className="font-bold uppercase text-aubergine-700 block">Total Approved Points</span>
                  <span className="font-extrabold text-xl text-aubergine-900 flex items-center gap-1">
                    <Award className="w-5 h-5 text-marigold-600" />
                    {totalPoints.toLocaleString()} pts
                  </span>
                </div>
              </div>
            </div>

            <div className="shrink-0">
              <button
                onClick={() => {
                  setEditingSubmission(null);
                  setFormOpen(true);
                }}
                className="btn-aubergine py-3 px-5 text-sm shadow-md"
              >
                <Plus className="w-5 h-5 text-marigold-400" />
                + Add New Achievement
              </button>
            </div>
          </div>
        </section>

        {/* Achievements Table */}
        <section className="card-surface overflow-hidden">
          <div className="px-6 py-4 border-b border-ice-silver-200 flex items-center justify-between bg-white">
            <div>
              <h2 className="text-lg font-bold text-aubergine-900">My Submitted Achievements</h2>
              <p className="text-xs text-slate-500">
                Track verification status, admin remarks, and approved semester points.
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-ice-silver-100 text-aubergine-800">
              {submissions.length} Total
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-ice-silver-50 border-b border-ice-silver-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">S.No.</th>
                  <th className="py-3 px-3">Event Name</th>
                  <th className="py-3 px-3">Event Category</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Achievement Type</th>
                  <th className="py-3 px-3">Place</th>
                  <th className="py-3 px-3">Submitted Date</th>
                  <th className="py-3 px-3">Verification Status</th>
                  <th className="py-3 px-3 text-right">Points Awarded</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ice-silver-100 text-sm">
                {submissions.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-500 text-sm">
                      No achievements submitted yet. Click <strong>+ Add New Achievement</strong> to record your first entry.
                    </td>
                  </tr>
                ) : (
                  submissions.map((sub, idx) => {
                    const canModify = sub.status === 'PENDING' || sub.status === 'RESUBMISSION_REQUIRED';
                    return (
                      <tr key={sub.id} className="hover:bg-ice-silver-50/70 transition-colors">
                        <td className="py-3 px-4 font-semibold text-slate-500">{idx + 1}</td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-aubergine-900">{sub.event_name}</div>
                          <div className="text-[11px] font-mono text-slate-400">{sub.submission_uid}</div>
                        </td>
                        <td className="py-3 px-3 text-xs font-medium text-slate-700">{sub.event_category_name}</td>
                        <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">{sub.event_date}</td>
                        <td className="py-3 px-3 text-xs font-semibold text-slate-700">{sub.achievement_type_display}</td>
                        <td className="py-3 px-3 text-xs text-slate-600">{sub.place_display}</td>
                        <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                          {new Date(sub.submitted_at).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={sub.status} />
                          {sub.admin_remarks && (
                            <div className="text-[11px] text-amber-800 mt-1 max-w-[200px] truncate" title={sub.admin_remarks}>
                              Note: {sub.admin_remarks}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold text-aubergine-800">
                          {sub.status === 'APPROVED' ? sub.points_awarded.toLocaleString() : '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => setViewingSubmission(sub)}
                              className="p-1.5 rounded-lg text-aubergine-700 hover:bg-aubergine-50"
                              title="View details & remarks"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {canModify && (
                              <>
                                <button
                                  onClick={() => {
                                    setEditingSubmission(sub);
                                    setFormOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50"
                                  title="Edit / Resubmit"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleWithdraw(sub)}
                                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                  title="Withdraw submission"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <SubmissionFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        categories={categories}
        initialData={editingSubmission}
        onSaved={() => {
          fetchData();
          refreshProfile();
        }}
      />

      <SubmissionDetailModal
        submission={viewingSubmission}
        onClose={() => setViewingSubmission(null)}
      />
    </AppLayout>
  );
}
