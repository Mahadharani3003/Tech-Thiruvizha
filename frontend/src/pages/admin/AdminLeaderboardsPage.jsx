import { useCallback, useEffect, useState } from 'react';
import { Award, Calendar, Download, Medal, Scale, Trophy } from 'lucide-react';
import axiosClient, { getApiErrorMessage } from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import LeaderboardCard from '../../components/LeaderboardCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import Modal from '../../components/Modal';
import { useToast } from '../../context/ToastContext';

const YEARS = ['I Year', 'II Year', 'III Year'];

export default function AdminLeaderboardsPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('weekly');
  const [semesters, setSemesters] = useState([]);
  const [semesterId, setSemesterId] = useState('');
  const [department, setDepartment] = useState('');
  const [departments, setDepartments] = useState([]);

  const [weeklyData, setWeeklyData] = useState(null);
  const [semesterData, setSemesterData] = useState(null);
  const [recognitionData, setRecognitionData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [tieModalOpen, setTieModalOpen] = useState(false);
  const [tieOrders, setTieOrders] = useState({});

  useEffect(() => {
    Promise.all([axiosClient.get('/admin/semesters/'), axiosClient.get('/departments/')]).then(([sRes, dRes]) => {
      setSemesters(sRes.data || []);
      setDepartments(dRes.data || []);
      const active = (sRes.data || []).find((s) => s.is_active);
      if (active) setSemesterId(String(active.id));
    });
  }, []);

  const loadBoards = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (semesterId) params.semester_id = semesterId;
      if (department) params.department = department;

      const [wRes, sRes, rRes] = await Promise.all([
        axiosClient.get('/leaderboards/weekly/', { params: semesterId ? { semester_id: semesterId } : {} }),
        axiosClient.get('/leaderboards/semester/', { params }),
        axiosClient.get('/admin/leaderboards/recognition/', { params: semesterId ? { semester_id: semesterId } : {} }),
      ]);
      setWeeklyData(wRes.data);
      setSemesterData(sRes.data);
      setRecognitionData(rRes.data);

      const initialOrders = {};
      (sRes.data?.unresolved_ties || []).forEach((t, idx) => {
        initialOrders[t.student_id] = t.tie_override_order || idx + 1;
      });
      setTieOrders(initialOrders);
    } finally {
      setLoading(false);
    }
  }, [semesterId, department]);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  const downloadExport = async (reportType, exportFormat) => {
    try {
      const params = { report_type: reportType, export_format: exportFormat };
      if (semesterId) params.semester_id = semesterId;
      const res = await axiosClient.get('/admin/reports/export/', { params, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `tech_thiruvizha_${reportType}.${exportFormat}`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleSaveTies = async (e) => {
    e.preventDefault();
    try {
      const resolutions = Object.entries(tieOrders).map(([sid, order]) => ({
        student_id: Number(sid),
        priority_order: Number(order),
        notes: 'Admin tie-break priority review',
      }));
      await axiosClient.post('/admin/leaderboards/resolve-tie/', {
        semester_id: semesterId || undefined,
        resolutions,
      });
      showToast('Tie resolution priority saved.');
      setTieModalOpen(false);
      loadBoards();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const unresolvedTies = semesterData?.unresolved_ties || [];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-aubergine-900 flex items-center gap-2">
              <Trophy className="w-6 h-6 text-marigold-600" />
              Leaderboards & Final Recognition
            </h1>
            <p className="text-sm text-slate-600">
              Monitor Weekly Top-5, full Semester Rankings, tie-breakers, and the Final Top-3 per year (9 recipients).
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {unresolvedTies.length > 0 && (
              <button onClick={() => setTieModalOpen(true)} className="btn-secondary border-amber-400 text-amber-900 bg-amber-50">
                <Scale className="w-4 h-4" /> Review Ties ({unresolvedTies.length})
              </button>
            )}
            <button onClick={() => downloadExport('final_top_three', 'xlsx')} className="btn-secondary">
              <Download className="w-4 h-4" /> Top-3 Excel
            </button>
            <button onClick={() => downloadExport('final_top_three', 'pdf')} className="btn-primary">
              <Download className="w-4 h-4" /> Top-3 PDF
            </button>
          </div>
        </div>

        {/* Filter & Tabs Bar */}
        <div className="card-surface p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="inline-flex rounded-xl bg-ice-silver-100 p-1">
            {[
              { id: 'weekly', label: 'Weekly Top 5' },
              { id: 'semester', label: 'Semester Rankings' },
              { id: 'recognition', label: 'Final Top 3 Recognition' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                  tab === t.id ? 'bg-aubergine-800 text-white shadow-sm' : 'text-slate-600 hover:text-aubergine-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={semesterId}
              onChange={(e) => setSemesterId(e.target.value)}
              className="input-field text-xs w-auto"
            >
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.is_active ? '(Active)' : ''}
                </option>
              ))}
            </select>
            {tab === 'semester' && (
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="input-field text-xs w-auto"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.department_code || d.department} value={d.department_code || d.department}>
                    {d.department_code} – {d.department}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Computing leaderboards..." />
        ) : tab === 'weekly' ? (
          <div className="space-y-4">
            <div className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-aubergine-700" />
              Current Week: <strong>{weeklyData?.week_start}</strong> to <strong>{weeklyData?.week_end}</strong>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {YEARS.map((y) => (
                <LeaderboardCard key={y} yearLabel={y} entries={weeklyData?.leaderboards?.[y] || []} />
              ))}
            </div>
          </div>
        ) : tab === 'semester' ? (
          <div className="grid grid-cols-1 gap-6">
            {YEARS.map((y) => (
              <LeaderboardCard
                key={y}
                yearLabel={`${y} – Complete Semester Rankings`}
                entries={semesterData?.leaderboards?.[y] || []}
                showRollNumber
                showStats
              />
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="card-surface p-6 bg-aubergine-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-marigold-500 text-aubergine-900">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold">TECH THIRUVIZHA 1.0 – Final Recognition (Top 9)</h2>
                  <p className="text-xs text-aubergine-200">
                    Top 3 outstanding achievers from I Year, II Year, and III Year · Automatic tie-breaker: 1st Prizes → Approved Count.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {YEARS.map((y) => {
                const top3 = recognitionData?.recognition_by_year?.[y] || [];
                return (
                  <div key={y} className="card-surface p-5 space-y-4">
                    <h3 className="text-base font-extrabold text-aubergine-900 border-b border-ice-silver-200 pb-2 flex items-center gap-2">
                      <Medal className="w-5 h-5 text-marigold-600" /> {y} Top 3
                    </h3>
                    {top3.length === 0 ? (
                      <p className="text-xs text-slate-500 py-6 text-center">No ranked students yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {top3.map((stu) => (
                          <div key={stu.student_id} className="p-3.5 rounded-xl bg-ice-silver-50 border border-ice-silver-200 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <span
                                className={`w-8 h-8 rounded-full font-extrabold text-sm flex items-center justify-center shrink-0 ${
                                  stu.rank === 1
                                    ? 'bg-marigold-400 text-aubergine-900'
                                    : stu.rank === 2
                                    ? 'bg-slate-200 text-slate-800'
                                    : 'bg-amber-700/20 text-amber-900'
                                }`}
                              >
                                #{stu.rank}
                              </span>
                              <div>
                                <div className="font-bold text-aubergine-900 text-sm">{stu.student_name}</div>
                                <div className="text-[11px] text-slate-500 font-mono">
                                  {stu.roll_number} · {stu.department_code}
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-extrabold text-aubergine-800">{stu.total_points.toLocaleString()}</div>
                              <div className="text-[10px] text-slate-500">{stu.first_prizes} 1st prizes</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Tie Resolution Modal */}
      <Modal
        isOpen={tieModalOpen}
        onClose={() => setTieModalOpen(false)}
        title="Review Unresolved Tie Scores"
        subtitle="Set priority order (1 = highest) for tied students after automatic tie-breakers."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveTies} className="space-y-4">
          <div className="space-y-2">
            {unresolvedTies.map((t) => (
              <div key={t.student_id} className="p-3 rounded-lg bg-ice-silver-50 border border-ice-silver-200 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-aubergine-900">{t.student_name} ({t.roll_number})</div>
                  <div className="text-slate-500">
                    {t.year_of_study} · {t.total_points} pts · {t.first_prizes} 1st prizes · {t.approved_count} approved
                  </div>
                </div>
                <input
                  type="number"
                  min={1}
                  value={tieOrders[t.student_id] || 1}
                  onChange={(e) => setTieOrders((p) => ({ ...p, [t.student_id]: e.target.value }))}
                  className="input-field w-20 text-center"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTieModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Tie Resolution
            </button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
