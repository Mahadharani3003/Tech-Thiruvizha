import { useCallback, useEffect, useState } from 'react';
import { BarChart3, FileSpreadsheet, FileText } from 'lucide-react';
import axiosClient, { getApiErrorMessage } from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useToast } from '../../context/ToastContext';

const REPORT_TYPES = [
  { id: 'student_wise', label: 'Student-Wise Achievement Report' },
  { id: 'department_wise', label: 'Department-Wise Report' },
  { id: 'year_wise', label: 'Year-Wise Report' },
  { id: 'category_wise', label: 'Event Category Report' },
  { id: 'weekly_leaderboard', label: 'Weekly Leaderboard Report' },
  { id: 'semester_leaderboard', label: 'Semester Leaderboard Report' },
  { id: 'pending_verifications', label: 'Pending Verification Requests Report' },
  { id: 'final_top_three', label: 'Final Top-Three Recognition Report' },
];

export default function AdminReportsPage() {
  const { showToast } = useToast();
  const [reportType, setReportType] = useState('student_wise');
  const [semesters, setSemesters] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [filters, setFilters] = useState({ semester_id: '', department: '', year: '', category_id: '' });

  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      axiosClient.get('/admin/semesters/'),
      axiosClient.get('/departments/'),
    ]).then(([sRes, dRes]) => {
      setSemesters(sRes.data || []);
      setDepartments(dRes.data || []);
      const active = (sRes.data || []).find((s) => s.is_active);
      if (active) setFilters((p) => ({ ...p, semester_id: String(active.id) }));
    });
  }, []);

  const fetchPreview = useCallback(async () => {
    setLoading(true);
    try {
      const params = { report_type: reportType };
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      const res = await axiosClient.get('/admin/reports/preview/', { params });
      setPreview(res.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [reportType, filters, showToast]);

  useEffect(() => {
    fetchPreview();
  }, [fetchPreview]);

  const handleExport = async (exportFormat) => {
    try {
      const params = { report_type: reportType, export_format: exportFormat };
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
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

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-aubergine-900 flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-marigold-600" />
              Reports & Exports
            </h1>
            <p className="text-sm text-slate-600">
              Generate official Excel and PDF institutional reports for SRC records and management review.
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => handleExport('xlsx')} className="btn-secondary">
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" /> Export Excel
            </button>
            <button onClick={() => handleExport('pdf')} className="btn-primary">
              <FileText className="w-4 h-4" /> Export PDF
            </button>
          </div>
        </div>

        {/* Report Selector & Filters */}
        <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="input-field text-xs font-semibold lg:col-span-2"
          >
            {REPORT_TYPES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>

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
        </div>

        {/* Report Preview Table */}
        <div className="card-surface overflow-hidden">
          <div className="px-6 py-4 bg-aubergine-800 text-white flex items-center justify-between">
            <h2 className="font-bold text-sm">{preview?.title || 'Report Preview'}</h2>
            <span className="text-xs text-marigold-300 font-semibold">
              {preview?.total_rows || 0} Rows
            </span>
          </div>
          {loading ? (
            <LoadingSpinner label="Generating report preview..." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-ice-silver-50 border-b border-ice-silver-200 text-[11px] font-bold uppercase text-slate-500">
                    {(preview?.headers || []).map((h, i) => (
                      <th key={i} className="py-3 px-4 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ice-silver-100">
                  {(preview?.rows || []).length === 0 ? (
                    <tr>
                      <td colSpan={preview?.headers?.length || 1} className="py-10 text-center text-xs text-slate-500">
                        No matching data for this report and filter combination.
                      </td>
                    </tr>
                  ) : (
                    preview.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-ice-silver-50">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="py-2.5 px-4 text-xs text-slate-800 whitespace-nowrap">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
