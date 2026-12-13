import { useEffect, useState } from 'react';
import { Award, History, Save } from 'lucide-react';
import axiosClient, { getApiErrorMessage } from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useToast } from '../../context/ToastContext';

export default function AdminPointsPage() {
  const { showToast } = useToast();
  const [rule, setRule] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadRules = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get('/scoring/admin/rules/');
      setRule(res.data.active_rule);
      setHistory(res.data.history || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRules();
  }, []);

  const updateCat = (catId, field, value) => {
    setRule((prev) => ({
      ...prev,
      category_configs: prev.category_configs.map((c) =>
        c.category.id === catId ? { ...c, [field]: Number(value) } : c
      ),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axiosClient.post('/scoring/admin/rules/', {
        max_winning_points: Number(rule.max_winning_points),
        min_winning_points: Number(rule.min_winning_points),
        max_participation_points: Number(rule.max_participation_points),
        min_participation_points: Number(rule.min_participation_points),
        first_prize_pct: rule.first_prize_pct,
        second_prize_pct: rule.second_prize_pct,
        third_prize_pct: rule.third_prize_pct,
        others_prize_pct: rule.others_prize_pct,
        hackathon_outside_tn_bonus_pct: rule.hackathon_outside_tn_bonus_pct,
        hackathon_company_bonus_pct: rule.hackathon_company_bonus_pct,
        online_deduction_pct: rule.online_deduction_pct,
        notes: rule.notes || '',
        categories: rule.category_configs.map((c) => ({
          category_id: c.category.id,
          participation_points: Number(c.participation_points),
          winning_points: Number(c.winning_points),
        })),
      });
      showToast('New scoring rule version published! Historical approvals retain their original rule version.');
      loadRules();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !rule) {
    return (
      <AppLayout>
        <LoadingSpinner label="Loading scoring engine configuration..." />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-aubergine-900 flex items-center gap-2">
              <Award className="w-6 h-6 text-marigold-600" />
              Points Allocation Engine (v{rule.version})
            </h1>
            <p className="text-sm text-slate-600">
              Configure category base scores, prize multipliers, Hackathon bonuses, and online deductions.
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Category Points Table */}
          <div className="card-surface overflow-hidden">
            <div className="px-6 py-4 bg-aubergine-800 text-white">
              <h2 className="font-bold text-sm uppercase tracking-wider">Category Base Scores</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-ice-silver-50 border-b border-ice-silver-200 text-xs font-bold uppercase text-slate-500">
                    <th className="py-3 px-5">Priority</th>
                    <th className="py-3 px-4">Event Category</th>
                    <th className="py-3 px-4">Participation Points ({rule.min_participation_points}–{rule.max_participation_points})</th>
                    <th className="py-3 px-5">Winning Points ({rule.min_winning_points}–{rule.max_winning_points})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ice-silver-100">
                  {rule.category_configs.map((cfg) => (
                    <tr key={cfg.id}>
                      <td className="py-3 px-5 font-bold text-slate-500">{cfg.category.priority}</td>
                      <td className="py-3 px-4 font-bold text-aubergine-900">{cfg.category.name}</td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          min={rule.min_participation_points}
                          max={rule.max_participation_points}
                          value={cfg.participation_points}
                          onChange={(e) => updateCat(cfg.category.id, 'participation_points', e.target.value)}
                          className="input-field max-w-[160px]"
                        />
                      </td>
                      <td className="py-3 px-5">
                        <input
                          type="number"
                          min={rule.min_winning_points}
                          max={rule.max_winning_points}
                          value={cfg.winning_points}
                          onChange={(e) => updateCat(cfg.category.id, 'winning_points', e.target.value)}
                          className="input-field max-w-[160px]"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Multipliers, Bonuses, Deductions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card-surface p-5 space-y-4">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-aubergine-800">
                Winning Place Multipliers (%)
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: 'first_prize_pct', label: '1st Prize (%)' },
                  { key: 'second_prize_pct', label: '2nd Prize (%)' },
                  { key: 'third_prize_pct', label: '3rd Prize (%)' },
                  { key: 'others_prize_pct', label: 'Other Awards (%)' },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">{f.label}</label>
                    <input
                      type="number"
                      step="0.01"
                      value={rule[f.key]}
                      onChange={(e) => setRule((p) => ({ ...p, [f.key]: e.target.value }))}
                      className="input-field"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="card-surface p-5 space-y-4">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-aubergine-800">
                Bonuses, Deductions & Version Notes
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Hackathon Outside TN (+%)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={rule.hackathon_outside_tn_bonus_pct}
                    onChange={(e) => setRule((p) => ({ ...p, hackathon_outside_tn_bonus_pct: e.target.value }))}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Hackathon Company (+%)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={rule.hackathon_company_bonus_pct}
                    onChange={(e) => setRule((p) => ({ ...p, hackathon_company_bonus_pct: e.target.value }))}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Online Deduction (-%)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={rule.online_deduction_pct}
                    onChange={(e) => setRule((p) => ({ ...p, online_deduction_pct: e.target.value }))}
                    className="input-field"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Rule Version Change Notes</label>
                <input
                  type="text"
                  value={rule.notes || ''}
                  onChange={(e) => setRule((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Describe why this rule version is being updated..."
                  className="input-field"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary px-6">
              <Save className="w-4 h-4" />
              {saving ? 'Publishing Rule Version...' : 'Publish Updated Scoring Rules'}
            </button>
          </div>
        </form>

        {/* Version History */}
        <div className="card-surface p-5">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-aubergine-800 flex items-center gap-2 mb-3">
            <History className="w-4 h-4 text-marigold-600" /> Rule Version History
          </h3>
          <div className="space-y-2 text-xs">
            {history.map((h) => (
              <div key={h.id} className="p-3 rounded-lg bg-ice-silver-50 border border-ice-silver-200 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-extrabold text-aubergine-900">v{h.version}</span>{' '}
                  {h.is_active && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                      ACTIVE
                    </span>
                  )}
                  <span className="text-slate-600 ml-2">{h.notes || 'No notes'}</span>
                </div>
                <span className="text-slate-400">
                  By {h.created_by_username || 'System'} · {new Date(h.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
