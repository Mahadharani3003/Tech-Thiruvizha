import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  MapPin,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react';
import axiosClient, { getApiErrorMessage } from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import LoadingSpinner from '../../components/LoadingSpinner';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function AdminVerificationsPage() {
  const { showToast } = useToast();
  const [submissions, setSubmissions] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    status: 'PENDING',
    department: '',
    year: '',
    category_id: '',
    date_from: '',
    date_to: '',
    duplicates_only: false,
    search: '',
  });

  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    Promise.all([axiosClient.get('/departments/'), axiosClient.get('/scoring/categories/')]).then(
      ([dRes, cRes]) => {
        setDepartments(dRes.data || []);
        setCategories(cRes.data || []);
      }
    );
  }, []);

  const fetchSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: 20 };
      Object.entries(filters).forEach(([k, v]) => {
        if (typeof v === 'boolean') {
          if (v) params[k] = 'true';
        } else if (v) {
          params[k] = v;
        }
      });
      const res = await axiosClient.get('/admin/submissions/', { params });
      setSubmissions(res.data.results || []);
      setCount(res.data.count || 0);
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    fetchSubmissions();
  }, [fetchSubmissions]);

  const openReview = (sub) => {
    setSelected(sub);
    setRemarks(sub.admin_remarks || '');
  };

  const handleAction = async (actionType) => {
    if (!selected) return;
    if ((actionType === 'reject' || actionType === 'request-resubmission') && !remarks.trim()) {
      showToast('Remarks / reason is mandatory for rejection or resubmission.', 'error');
      return;
    }
    setProcessing(true);
    try {
      await axiosClient.post(`/admin/submissions/${selected.id}/${actionType}/`, { remarks });
      showToast(
        actionType === 'approve'
          ? 'Submission approved and points allocated!'
          : actionType === 'reject'
          ? 'Submission rejected.'
          : 'Resubmission requested from student.'
      );
      setSelected(null);
      fetchSubmissions();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setProcessing(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(count / 20));

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-aubergine-900">Verification Requests</h1>
          <p className="text-sm text-slate-600">
            Inspect certificates, geotagged photos, and duplicate flags before approving points.
          </p>
        </div>

        {/* Filters */}
        <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => {
                setPage(1);
                setFilters((p) => ({ ...p, search: e.target.value }));
              }}
              placeholder="Search ID, event, roll no..."
              className="input-field pl-9 text-xs"
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => {
              setPage(1);
              setFilters((p) => ({ ...p, status: e.target.value }));
            }}
            className="input-field text-xs"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending Verification</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="RESUBMISSION_REQUIRED">Resubmission Required</option>
          </select>

          <select
            value={filters.department}
            onChange={(e) => {
              setPage(1);
              setFilters((p) => ({ ...p, department: e.target.value }));
            }}
            className="input-field text-xs"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.department_code || d.department} value={d.department_code || d.department}>
                {d.department_code} – {d.department}
              </option>
            ))}
          </select>

          <select
            value={filters.year}
            onChange={(e) => {
              setPage(1);
              setFilters((p) => ({ ...p, year: e.target.value }));
            }}
            className="input-field text-xs"
          >
            <option value="">All Years</option>
            <option value="I Year">I Year</option>
            <option value="II Year">II Year</option>
            <option value="III Year">III Year</option>
          </select>

          <select
            value={filters.category_id}
            onChange={(e) => {
              setPage(1);
              setFilters((p) => ({ ...p, category_id: e.target.value }));
            }}
            className="input-field text-xs"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filters.date_from}
            onChange={(e) => {
              setPage(1);
              setFilters((p) => ({ ...p, date_from: e.target.value }));
            }}
            className="input-field text-xs"
            title="Submitted From"
          />

          <input
            type="date"
            value={filters.date_to}
            onChange={(e) => {
              setPage(1);
              setFilters((p) => ({ ...p, date_to: e.target.value }));
            }}
            className="input-field text-xs"
            title="Submitted To"
          />

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={filters.duplicates_only}
              onChange={(e) => {
                setPage(1);
                setFilters((p) => ({ ...p, duplicates_only: e.target.checked }));
              }}
            />
            <span>Suspected Duplicates Only</span>
          </label>
        </div>

        {/* Table */}
        <div className="card-surface overflow-hidden">
          {loading ? (
            <LoadingSpinner label="Loading verification queue..." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-ice-silver-50 border-b border-ice-silver-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-3 px-4">Submission ID</th>
                    <th className="py-3 px-3">Student</th>
                    <th className="py-3 px-3">Event & Category</th>
                    <th className="py-3 px-3">Achievement</th>
                    <th className="py-3 px-3">Submitted</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Points</th>
                    <th className="py-3 px-4 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ice-silver-100">
                  {submissions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-xs text-slate-500">
                        No verification requests match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    submissions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-ice-silver-50">
                        <td className="py-3 px-4 font-mono text-xs font-bold text-aubergine-800">
                          {sub.submission_uid}
                          {sub.suspected_duplicate_uid && (
                            <span className="mt-1 block text-[10px] font-sans font-bold text-amber-700">
                              ⚠ Dup check: {sub.suspected_duplicate_uid}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">{sub.student_name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {sub.roll_number} · {sub.year_of_study} · {sub.department_code}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-aubergine-900">{sub.event_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {sub.event_category_name} · {sub.event_mode_display}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs">
                          <div className="font-semibold">{sub.achievement_type_display}</div>
                          {sub.place !== 'NA' && <div className="text-slate-500">{sub.place_display}</div>}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-500">
                          {new Date(sub.submitted_at).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={sub.status} />
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold text-aubergine-800">
                          {sub.status === 'APPROVED'
                            ? sub.points_awarded
                            : sub.points_preview
                            ? `~${sub.points_preview.final_points}`
                            : '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button onClick={() => openReview(sub)} className="btn-aubergine py-1.5 px-3 text-xs">
                            <Eye className="w-3.5 h-3.5" /> Inspect
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          <div className="px-5 py-3 bg-ice-silver-50 border-t border-ice-silver-200 flex items-center justify-between text-xs">
            <span className="text-slate-600">
              Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({count} total)
            </span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary py-1.5 px-3 text-xs">
                Previous
              </button>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="btn-secondary py-1.5 px-3 text-xs">
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Verification Inspection Modal */}
      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Verify Submission: ${selected.submission_uid}` : ''}
        subtitle={selected ? `${selected.student_name} (${selected.roll_number}) · ${selected.department}` : ''}
        maxWidth="max-w-4xl"
      >
        {selected && (
          <div className="space-y-5">
            {selected.suspected_duplicate_uid && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <strong>Suspected Duplicate Flag:</strong> {selected.duplicate_flag_reason}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs bg-ice-silver-50 p-4 rounded-xl border border-ice-silver-200">
              <div>
                <span className="font-bold uppercase text-slate-400 block">Event Name</span>
                <span className="font-bold text-aubergine-900 text-sm">{selected.event_name}</span>
              </div>
              <div>
                <span className="font-bold uppercase text-slate-400 block">Category & Date</span>
                <span className="font-semibold text-slate-800">{selected.event_category_name} · {selected.event_date}</span>
              </div>
              <div>
                <span className="font-bold uppercase text-slate-400 block">Organizer</span>
                <span className="font-semibold text-slate-800">{selected.conducted_by_display}: {selected.organizer_name}</span>
              </div>
              <div>
                <span className="font-bold uppercase text-slate-400 block">Achievement & Place</span>
                <span className="font-semibold text-slate-800">
                  {selected.achievement_type_display} {selected.place !== 'NA' ? `(${selected.place_display})` : ''}
                </span>
              </div>
              <div>
                <span className="font-bold uppercase text-slate-400 block">Mode & Location</span>
                <span className="font-semibold text-slate-800">
                  {selected.event_mode_display} · {selected.exact_location} ({selected.location_scope_display})
                </span>
              </div>
              <div>
                <span className="font-bold uppercase text-slate-400 block">Student Contact</span>
                <span className="font-semibold text-slate-800">{selected.contact_number_at_submission}</span>
              </div>
              {selected.other_achievement_details && (
                <div className="sm:col-span-3">
                  <span className="font-bold uppercase text-slate-400 block">Other Achievement Details</span>
                  <p className="text-slate-700">{selected.other_achievement_details}</p>
                </div>
              )}
              {selected.has_preliminary_rounds && (
                <div className="sm:col-span-3">
                  <span className="font-bold uppercase text-slate-400 block">
                    Preliminary Rounds ({selected.preliminary_rounds_count})
                  </span>
                  <p className="text-slate-700">{selected.preliminary_rounds_description}</p>
                </div>
              )}
            </div>

            {/* Points Calculation Preview */}
            {selected.points_preview && (
              <div className="p-4 rounded-xl bg-aubergine-50 border border-aubergine-200 text-xs space-y-1">
                <div className="font-extrabold text-aubergine-900 uppercase tracking-wider">
                  Points Engine Calculation (Rule v{selected.points_preview.rule_version})
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-1 text-slate-700 pt-1">
                  <span>Base: <strong>{selected.points_preview.base_points}</strong></span>
                  <span>Place Applied ({selected.points_preview.place_multiplier_pct}%): <strong>{selected.points_preview.place_applied_points}</strong></span>
                  <span>Bonus ({selected.points_preview.bonus_pct}%): <strong>+{selected.points_preview.bonus_points}</strong></span>
                  <span>Online Deduction ({selected.points_preview.deduction_pct}%): <strong>-{selected.points_preview.deduction_points}</strong></span>
                  <span className="text-aubergine-900 font-extrabold text-sm">
                    Final Awarded Score: {selected.points_preview.final_points} pts
                  </span>
                </div>
              </div>
            )}

            {/* Evidence Photos */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {selected.certificate_url && (
                <div>
                  <div className="text-xs font-bold text-slate-600 mb-1">Certificate Document</div>
                  <a href={selected.certificate_url} target="_blank" rel="noreferrer">
                    <img
                      src={selected.certificate_url}
                      alt="Certificate"
                      className="w-full h-56 object-contain bg-ice-silver-50 rounded-xl border border-ice-silver-200"
                    />
                  </a>
                </div>
              )}
              {selected.geotag_url && (
                <div>
                  <div className="text-xs font-bold text-slate-600 mb-1 flex items-center justify-between">
                    <span>Geotagged Photo</span>
                    {selected.geotag_exif_verified ? (
                      <a
                        href={`https://maps.google.com/?q=${selected.geotag_latitude},${selected.geotag_longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-700 inline-flex items-center gap-1 hover:underline"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        {selected.geotag_latitude}, {selected.geotag_longitude}
                      </a>
                    ) : (
                      <span className="text-amber-700">No EXIF GPS metadata</span>
                    )}
                  </div>
                  <a href={selected.geotag_url} target="_blank" rel="noreferrer">
                    <img
                      src={selected.geotag_url}
                      alt="Geotagged Photo"
                      className="w-full h-56 object-contain bg-ice-silver-50 rounded-xl border border-ice-silver-200"
                    />
                  </a>
                </div>
              )}
            </div>

            {/* Verification History Timeline */}
            {selected.verification_history?.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-ice-silver-200">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Verification Audit History
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {selected.verification_history.map((h) => (
                    <div key={h.id} className="text-xs p-2 rounded-lg bg-ice-silver-50 border border-ice-silver-200 flex justify-between gap-2">
                      <div>
                        <span className="font-bold text-aubergine-800">{h.action.replace(/_/g, ' ')}</span>
                        <span className="text-slate-500"> ({h.performed_by_username || 'System'})</span>
                        {h.remarks && <span className="text-slate-700"> — {h.remarks}</span>}
                      </div>
                      <span className="text-slate-400 shrink-0">{new Date(h.created_at).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Admin Decision Controls */}
            {selected.status !== 'APPROVED' && selected.status !== 'REJECTED' ? (
              <div className="space-y-3 pt-3 border-t border-ice-silver-200">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Verification Remarks (Mandatory for Rejection or Resubmission)
                  </label>
                  <textarea
                    rows={2}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Enter verification comments or rejection/resubmission reason..."
                    className="input-field"
                  />
                </div>
                <div className="flex flex-wrap justify-end gap-2.5">
                  <button
                    disabled={processing}
                    onClick={() => handleAction('reject')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" /> Reject
                  </button>
                  <button
                    disabled={processing}
                    onClick={() => handleAction('request-resubmission')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <RotateCcw className="w-4 h-4" /> Request Resubmission
                  </button>
                  <button
                    disabled={processing}
                    onClick={() => handleAction('approve')}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve & Allocate Points
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-ice-silver-100 text-xs text-slate-700 flex justify-between">
                <span>
                  Verified by <strong>{selected.verified_by_username || 'Admin'}</strong>
                  {selected.admin_remarks ? ` · Remarks: ${selected.admin_remarks}` : ''}
                </span>
                <StatusBadge status={selected.status} />
              </div>
            )}
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
