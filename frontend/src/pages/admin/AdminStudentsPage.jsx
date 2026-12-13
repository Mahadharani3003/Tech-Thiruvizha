import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  KeyRound,
  Plus,
  Search,
  Upload,
  Users,
} from 'lucide-react';
import axiosClient, { getApiErrorMessage } from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import LoadingSpinner from '../../components/LoadingSpinner';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

export default function AdminStudentsPage() {
  const { showToast } = useToast();
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({ search: '', year: '', department: '', is_active: '' });

  // Modals
  const [addOpen, setAddOpen] = useState(false);
  const [newStudent, setNewStudent] = useState({
    roll_number: '',
    full_name: '',
    department: '',
    department_code: '',
    year_of_study: 'I Year',
    contact_number: '',
  });

  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [importing, setImporting] = useState(false);

  const [editingStudent, setEditingStudent] = useState(null);
  const [viewingStudent, setViewingStudent] = useState(null);

  useEffect(() => {
    axiosClient.get('/departments/').then((res) => setDepartments(res.data || []));
  }, []);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: 25 };
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      const res = await axiosClient.get('/admin/students/', { params });
      setStudents(res.data.results || []);
      setCount(res.data.count || 0);
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const handleAddStudent = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/admin/students/', newStudent);
      showToast(`Student ${newStudent.roll_number.toUpperCase()} added successfully.`);
      setAddOpen(false);
      setNewStudent({ roll_number: '', full_name: '', department: '', department_code: '', year_of_study: 'I Year', contact_number: '' });
      fetchStudents();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleBulkImport = async (e) => {
    e.preventDefault();
    if (!importFile) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      const res = await axiosClient.post('/admin/students/bulk-import/', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(res.data);
      showToast(`Imported ${res.data.created_count} students.`);
      fetchStudents();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.patch(`/admin/students/${editingStudent.id}/`, {
        full_name: editingStudent.full_name,
        department: editingStudent.department,
        department_code: editingStudent.department_code,
        year_of_study: editingStudent.year_of_study,
        contact_number: editingStudent.contact_number,
        is_active: editingStudent.is_active,
      });
      showToast('Student record updated.');
      setEditingStudent(null);
      fetchStudents();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleResetPassword = async (student) => {
    if (!window.confirm(`Reset password to default for ${student.roll_number}?`)) return;
    try {
      const res = await axiosClient.post(`/admin/students/${student.id}/reset-password/`);
      showToast(res.data.detail);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleViewScoreboard = async (student) => {
    try {
      const res = await axiosClient.get(`/admin/students/${student.id}/`);
      setViewingStudent(res.data);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleExport = async () => {
    try {
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      const res = await axiosClient.get('/admin/students/export/', { params, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'tech_thiruvizha_students.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const totalPages = Math.max(1, Math.ceil(count / 25));

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-aubergine-900 flex items-center gap-2">
              <Users className="w-6 h-6 text-marigold-600" />
              Student Management
            </h1>
            <p className="text-sm text-slate-600">
              Manage {count.toLocaleString()} student accounts, bulk CSV/Excel imports, and individual scoreboards.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={handleExport} className="btn-secondary">
              <Download className="w-4 h-4" /> Export Excel
            </button>
            <button
              onClick={() => {
                setImportResult(null);
                setImportFile(null);
                setImportOpen(true);
              }}
              className="btn-aubergine"
            >
              <Upload className="w-4 h-4" /> Bulk Import CSV/Excel
            </button>
            <button onClick={() => setAddOpen(true)} className="btn-primary">
              <Plus className="w-4 h-4" /> Add Student
            </button>
          </div>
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
              placeholder="Search roll no or name..."
              className="input-field pl-9 text-xs"
            />
          </div>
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
            value={filters.is_active}
            onChange={(e) => {
              setPage(1);
              setFilters((p) => ({ ...p, is_active: e.target.value }));
            }}
            className="input-field text-xs"
          >
            <option value="">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
        </div>

        {/* Table */}
        <div className="card-surface overflow-hidden">
          {loading ? (
            <LoadingSpinner label="Loading students..." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-ice-silver-50 border-b border-ice-silver-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-3 px-4">Roll Number</th>
                    <th className="py-3 px-3">Student Name</th>
                    <th className="py-3 px-3">Year</th>
                    <th className="py-3 px-3">Department</th>
                    <th className="py-3 px-3">Contact</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Points</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ice-silver-100">
                  {students.map((s) => (
                    <tr key={s.id} className="hover:bg-ice-silver-50">
                      <td className="py-2.5 px-4 font-mono text-xs font-bold text-aubergine-800">{s.roll_number}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{s.full_name}</td>
                      <td className="py-2.5 px-3 text-xs">{s.year_of_study}</td>
                      <td className="py-2.5 px-3 text-xs text-slate-600">
                        {s.department_code ? `${s.department_code} – ${s.department}` : s.department}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600">{s.contact_number || '—'}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            s.is_active ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
                          }`}
                        >
                          {s.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-aubergine-800">
                        {(s.semester_points || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => handleViewScoreboard(s)}
                            className="p-1.5 rounded-lg text-aubergine-700 hover:bg-aubergine-50"
                            title="View scoreboard & history"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingStudent({ ...s })}
                            className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50"
                            title="Edit student"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleResetPassword(s)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-ice-silver-100"
                            title="Reset password to default"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          <div className="px-5 py-3 bg-ice-silver-50 border-t border-ice-silver-200 flex items-center justify-between text-xs">
            <span className="text-slate-600">
              Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({count} students)
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                Previous
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Add Student Modal */}
      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add Individual Student" maxWidth="max-w-lg">
        <form onSubmit={handleAddStudent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Roll Number *</label>
              <input
                type="text"
                required
                value={newStudent.roll_number}
                onChange={(e) => setNewStudent((p) => ({ ...p, roll_number: e.target.value.toUpperCase() }))}
                className="input-field font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Year *</label>
              <select
                value={newStudent.year_of_study}
                onChange={(e) => setNewStudent((p) => ({ ...p, year_of_study: e.target.value }))}
                className="input-field"
              >
                <option value="I Year">I Year</option>
                <option value="II Year">II Year</option>
                <option value="III Year">III Year</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">Student Name *</label>
              <input
                type="text"
                required
                value={newStudent.full_name}
                onChange={(e) => setNewStudent((p) => ({ ...p, full_name: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Department *</label>
              <input
                type="text"
                required
                value={newStudent.department}
                onChange={(e) => setNewStudent((p) => ({ ...p, department: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Dept Code</label>
              <input
                type="text"
                value={newStudent.department_code}
                onChange={(e) => setNewStudent((p) => ({ ...p, department_code: e.target.value.toUpperCase() }))}
                className="input-field uppercase"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">Contact Number</label>
              <input
                type="text"
                value={newStudent.contact_number}
                onChange={(e) => setNewStudent((p) => ({ ...p, contact_number: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Create Student Account
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk Import Modal */}
      <Modal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bulk Student Import (CSV / Excel)"
        subtitle="Expected columns: Roll Number, Name, Year, Department, Department Code, Contact Number (optional)"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleBulkImport} className="space-y-4">
          <input
            type="file"
            accept=".csv,.xlsx,.xlsm"
            required
            onChange={(e) => setImportFile(e.target.files?.[0] || null)}
            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-aubergine-800 file:text-white"
          />

          {importResult && (
            <div className="p-4 rounded-xl bg-ice-silver-50 border border-ice-silver-200 text-xs space-y-2">
              <div className="font-bold text-aubergine-900">
                Processed {importResult.total_rows} rows · Created: {importResult.created_count} · Skipped/Errors: {importResult.error_count}
              </div>
              {importResult.errors?.length > 0 && (
                <div className="max-h-40 overflow-y-auto space-y-1 text-rose-700">
                  {importResult.errors.map((err, i) => (
                    <div key={i}>
                      Row {err.row} ({err.roll_number}): {err.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setImportOpen(false)} className="btn-secondary">
              Close
            </button>
            <button type="submit" disabled={!importFile || importing} className="btn-primary">
              {importing ? 'Importing...' : 'Run Bulk Import'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Student Modal */}
      <Modal
        isOpen={Boolean(editingStudent)}
        onClose={() => setEditingStudent(null)}
        title={`Edit Student: ${editingStudent?.roll_number || ''}`}
        maxWidth="max-w-lg"
      >
        {editingStudent && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1">Student Name</label>
                <input
                  type="text"
                  required
                  value={editingStudent.full_name}
                  onChange={(e) => setEditingStudent((p) => ({ ...p, full_name: e.target.value }))}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Department</label>
                <input
                  type="text"
                  required
                  value={editingStudent.department}
                  onChange={(e) => setEditingStudent((p) => ({ ...p, department: e.target.value }))}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Dept Code</label>
                <input
                  type="text"
                  value={editingStudent.department_code}
                  onChange={(e) => setEditingStudent((p) => ({ ...p, department_code: e.target.value.toUpperCase() }))}
                  className="input-field uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Year</label>
                <select
                  value={editingStudent.year_of_study}
                  onChange={(e) => setEditingStudent((p) => ({ ...p, year_of_study: e.target.value }))}
                  className="input-field"
                >
                  <option value="I Year">I Year</option>
                  <option value="II Year">II Year</option>
                  <option value="III Year">III Year</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Contact Number</label>
                <input
                  type="text"
                  value={editingStudent.contact_number || ''}
                  onChange={(e) => setEditingStudent((p) => ({ ...p, contact_number: e.target.value }))}
                  className="input-field"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingStudent.is_active}
                    onChange={(e) => setEditingStudent((p) => ({ ...p, is_active: e.target.checked }))}
                  />
                  <span>Account Active</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingStudent(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Save Changes
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* View Individual Student Scoreboard Modal */}
      <Modal
        isOpen={Boolean(viewingStudent)}
        onClose={() => setViewingStudent(null)}
        title={viewingStudent ? `${viewingStudent.full_name} (${viewingStudent.roll_number})` : ''}
        subtitle={viewingStudent ? `${viewingStudent.year_of_study} · ${viewingStudent.department} · Total Approved Points: ${viewingStudent.total_approved_points}` : ''}
        maxWidth="max-w-4xl"
      >
        {viewingStudent && (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-ice-silver-50 border-b border-ice-silver-200 font-bold uppercase text-slate-500">
                    <th className="py-2.5 px-3">ID</th>
                    <th className="py-2.5 px-3">Event Name</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ice-silver-100">
                  {(viewingStudent.submissions || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No achievement submissions yet.
                      </td>
                    </tr>
                  ) : (
                    viewingStudent.submissions.map((sub) => (
                      <tr key={sub.id}>
                        <td className="py-2.5 px-3 font-mono">{sub.submission_uid}</td>
                        <td className="py-2.5 px-3 font-semibold text-aubergine-900">{sub.event_name}</td>
                        <td className="py-2.5 px-3">{sub.event_category_name}</td>
                        <td className="py-2.5 px-3">{sub.event_date}</td>
                        <td className="py-2.5 px-3">
                          <StatusBadge status={sub.status} />
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold">{sub.points_awarded}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
