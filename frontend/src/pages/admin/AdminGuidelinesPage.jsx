import { useEffect, useState } from 'react';
import { BookOpen, Edit3, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import axiosClient, { getApiErrorMessage } from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import LoadingSpinner from '../../components/LoadingSpinner';
import Modal from '../../components/Modal';
import { useToast } from '../../context/ToastContext';

const EMPTY_FORM = {
  title: '',
  content: '',
  display_order: 1,
  is_published: true,
  effective_date: new Date().toISOString().slice(0, 10),
};

export default function AdminGuidelinesPage() {
  const { showToast } = useToast();
  const [guidelines, setGuidelines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadGuidelines = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/admin/guidelines/');
      setGuidelines(res.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGuidelines();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, display_order: guidelines.length + 1 });
    setModalOpen(true);
  };

  const openEdit = (g) => {
    setEditing(g);
    setForm({
      title: g.title,
      content: g.content,
      display_order: g.display_order,
      is_published: g.is_published,
      effective_date: g.effective_date,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await axiosClient.patch(`/admin/guidelines/${editing.id}/`, form);
        showToast('Guideline updated.');
      } else {
        await axiosClient.post('/admin/guidelines/', form);
        showToast('Guideline created.');
      }
      setModalOpen(false);
      loadGuidelines();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const togglePublish = async (g) => {
    try {
      await axiosClient.patch(`/admin/guidelines/${g.id}/`, { is_published: !g.is_published });
      showToast(g.is_published ? 'Guideline unpublished.' : 'Guideline published.');
      loadGuidelines();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (g) => {
    if (!window.confirm(`Remove guideline "${g.title}"?`)) return;
    try {
      await axiosClient.delete(`/admin/guidelines/${g.id}/`);
      showToast('Guideline removed.');
      loadGuidelines();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-aubergine-900 flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-marigold-600" />
              Guidelines Management
            </h1>
            <p className="text-sm text-slate-600">
              Publish, edit, reorder, or archive official submission guidelines visible on the Student Portal.
            </p>
          </div>
          <button onClick={openCreate} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Guideline
          </button>
        </div>

        <div className="card-surface overflow-hidden">
          {loading ? (
            <LoadingSpinner label="Loading guidelines..." />
          ) : (
            <div className="divide-y divide-ice-silver-100">
              {guidelines.map((g) => (
                <div key={g.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-ice-silver-50/70">
                  <div className="flex items-start gap-3.5">
                    <span className="w-8 h-8 rounded-lg bg-aubergine-800 text-marigold-400 font-extrabold text-xs flex items-center justify-center shrink-0">
                      {g.display_order}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-aubergine-900 text-sm">{g.title}</h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            g.is_published ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {g.is_published ? 'Published' : 'Draft / Hidden'}
                        </span>
                        <span className="text-[11px] text-slate-400">Effective: {g.effective_date}</span>
                      </div>
                      <p className="text-sm text-slate-600 mt-1">{g.content}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => togglePublish(g)}
                      className="btn-secondary py-1.5 px-3 text-xs"
                      title={g.is_published ? 'Unpublish' : 'Publish'}
                    >
                      {g.is_published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {g.is_published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button onClick={() => openEdit(g)} className="p-2 rounded-lg text-amber-700 hover:bg-amber-50">
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(g)} className="p-2 rounded-lg text-rose-600 hover:bg-rose-50">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Guideline' : 'Add Official Guideline'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Rule Description *</label>
            <textarea
              rows={3}
              required
              value={form.content}
              onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Display Order</label>
              <input
                type="number"
                min={1}
                required
                value={form.display_order}
                onChange={(e) => setForm((p) => ({ ...p, display_order: Number(e.target.value) }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Effective Date *</label>
              <input
                type="date"
                required
                value={form.effective_date}
                onChange={(e) => setForm((p) => ({ ...p, effective_date: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_published}
              onChange={(e) => setForm((p) => ({ ...p, is_published: e.target.checked }))}
            />
            <span>Publish immediately to Student Portal</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Guideline
            </button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
