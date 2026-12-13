import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  FileText,
  Filter,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import axiosClient from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import LoadingSpinner from '../../components/LoadingSpinner';

const PIE_COLORS = ['#2E1042', '#E5A124', '#4A2069'];

export default function AdminDashboardPage() {
  const [analytics, setAnalytics] = useState(null);
  const [semesters, setSemesters] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({
    semester_id: '',
    department: '',
    year: '',
    category_id: '',
    date_from: '',
    date_to: '',
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axiosClient.get('/admin/semesters/'),
      axiosClient.get('/departments/'),
      axiosClient.get('/scoring/categories/'),
    ]).then(([sRes, dRes, cRes]) => {
      setSemesters(sRes.data || []);
      setDepartments(dRes.data || []);
      setCategories(cRes.data || []);
      const active = (sRes.data || []).find((s) => s.is_active);
      if (active) {
        setFilters((prev) => ({ ...prev, semester_id: String(active.id) }));
      }
    });
  }, []);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      const res = await axiosClient.get('/admin/analytics/', { params });
      setAnalytics(res.data);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const kpis = analytics?.kpis || {};
  const kpiCards = [
    { label: 'Registered Students', value: kpis.total_registered_students || 0, icon: Users, accent: 'bg-aubergine-800 text-white' },
    { label: 'Total Submissions', value: kpis.total_submissions || 0, icon: FileText, accent: 'bg-white text-aubergine-900' },
    { label: 'Pending Verification', value: kpis.pending_verifications || 0, icon: Clock, accent: 'bg-marigold-100 text-aubergine-900' },
    { label: 'Approved', value: kpis.approved_submissions || 0, icon: CheckCircle2, accent: 'bg-emerald-50 text-emerald-900' },
    { label: 'Rejected', value: kpis.rejected_submissions || 0, icon: XCircle, accent: 'bg-rose-50 text-rose-900' },
    { label: 'Total Points Awarded', value: (kpis.total_points_awarded || 0).toLocaleString(), icon: Award, accent: 'bg-marigold-500 text-aubergine-900' },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-aubergine-900">SRC Admin Analytics Dashboard</h1>
            <p className="text-sm text-slate-600">
              Institution-wide overview of TECH THIRUVIZHA 1.0 submissions, verifications, and student rankings.
            </p>
          </div>
        </div>

        {/* Filters */}
        <section className="card-surface p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-aubergine-800 mb-3">
            <Filter className="w-4 h-4 text-marigold-600" /> Analytics Filters
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <select
              value={filters.semester_id}
              onChange={(e) => setFilters((p) => ({ ...p, semester_id: e.target.value }))}
              className="input-field text-xs"
            >
              <option value="">Active Semester</option>
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={filters.department}
              onChange={(e) => setFilters((p) => ({ ...p, department: e.target.value }))}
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
              onChange={(e) => setFilters((p) => ({ ...p, year: e.target.value }))}
              className="input-field text-xs"
            >
              <option value="">All Years</option>
              <option value="I Year">I Year</option>
              <option value="II Year">II Year</option>
              <option value="III Year">III Year</option>
            </select>

            <select
              value={filters.category_id}
              onChange={(e) => setFilters((p) => ({ ...p, category_id: e.target.value }))}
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
              onChange={(e) => setFilters((p) => ({ ...p, date_from: e.target.value }))}
              className="input-field text-xs"
              title="Event Date From"
            />

            <input
              type="date"
              value={filters.date_to}
              onChange={(e) => setFilters((p) => ({ ...p, date_to: e.target.value }))}
              className="input-field text-xs"
              title="Event Date To"
            />
          </div>
        </section>

        {loading ? (
          <LoadingSpinner label="Computing analytics..." />
        ) : (
          <>
            {/* KPI Grid */}
            <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {kpiCards.map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.label} className={`rounded-xl p-4 border border-ice-silver-200 shadow-card ${card.accent}`}>
                    <div className="flex items-center justify-between mb-2">
                      <Icon className="w-5 h-5 opacity-80" />
                    </div>
                    <div className="text-2xl font-extrabold tracking-tight">{card.value}</div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider opacity-80 mt-0.5">
                      {card.label}
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Charts */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="card-surface p-5">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-aubergine-900 mb-4">
                  Department-wise Participation
                </h2>
                <div className="h-72">
                  {(analytics?.department_participation || []).length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      No submissions data for selected filters.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.department_participation}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E7EF" />
                        <XAxis dataKey="student__department_code" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="submissions" name="Submissions" fill="#2E1042" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="approved" name="Approved" fill="#E5A124" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="card-surface p-5">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-aubergine-900 mb-4">
                  Year-wise Participation
                </h2>
                <div className="h-72">
                  {(analytics?.year_participation || []).length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      No submissions data for selected filters.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.year_participation}
                          dataKey="submissions"
                          nameKey="student__year_of_study"
                          cx="50%"
                          cy="50%"
                          outerRadius={95}
                          label
                        >
                          {analytics.year_participation.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="card-surface p-5 lg:col-span-2">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-aubergine-900 mb-4">
                  Event Category-wise Submissions
                </h2>
                <div className="h-72">
                  {(analytics?.category_submissions || []).length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      No submissions data for selected filters.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.category_submissions}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E7EF" />
                        <XAxis dataKey="event_category__name" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="submissions" name="Total Submissions" fill="#4A2069" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="approved" name="Approved" fill="#E5A124" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </section>

            {/* Top Performing Students */}
            <section className="card-surface overflow-hidden">
              <div className="px-6 py-4 border-b border-ice-silver-200 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-marigold-600" />
                <h2 className="text-base font-bold text-aubergine-900">Top-Performing Active Students</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-ice-silver-50 border-b border-ice-silver-200 text-[11px] font-bold uppercase text-slate-500">
                      <th className="py-3 px-4">#</th>
                      <th className="py-3 px-3">Roll Number</th>
                      <th className="py-3 px-3">Student Name</th>
                      <th className="py-3 px-3">Year</th>
                      <th className="py-3 px-3">Department</th>
                      <th className="py-3 px-3 text-center">Approved Events</th>
                      <th className="py-3 px-4 text-right">Total Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ice-silver-100">
                    {(analytics?.top_performing_students || []).length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                          No approved student achievements recorded for these filters yet.
                        </td>
                      </tr>
                    ) : (
                      analytics.top_performing_students.map((s, idx) => (
                        <tr key={s.student_id} className="hover:bg-ice-silver-50">
                          <td className="py-2.5 px-4 font-bold text-slate-500">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-mono text-xs font-semibold text-aubergine-800">{s.student__roll_number}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{s.student__full_name}</td>
                          <td className="py-2.5 px-3 text-xs">{s.student__year_of_study}</td>
                          <td className="py-2.5 px-3 text-xs text-slate-600">{s.student__department_code || s.student__department}</td>
                          <td className="py-2.5 px-3 text-center font-semibold">{s.approved_events}</td>
                          <td className="py-2.5 px-4 text-right font-extrabold text-aubergine-800">
                            {(s.total_points || 0).toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </AppLayout>
  );
}
