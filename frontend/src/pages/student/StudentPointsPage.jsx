import { useEffect, useState } from 'react';
import { Award, Info } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function StudentPointsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axiosClient
      .get('/scoring/public/')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <AppLayout>
        <LoadingSpinner label="Loading points allocation table..." />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="card-surface p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold text-aubergine-900 flex items-center gap-2.5">
                <Award className="w-6 h-6 text-marigold-600" />
                Points Allocation Matrix
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Official TECH THIRUVIZHA 1.0 points structure for verified technical achievements.
              </p>
            </div>
            <div className="flex gap-3 text-xs">
              <div className="px-3.5 py-2 rounded-xl bg-marigold-50 border border-marigold-200 text-aubergine-900">
                <span className="block font-semibold text-slate-500">Max Winning</span>
                <span className="text-base font-extrabold">{data?.max_winning_points?.toLocaleString()} pts</span>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-aubergine-50 border border-aubergine-200 text-aubergine-900">
                <span className="block font-semibold text-slate-500">Max Participation</span>
                <span className="text-base font-extrabold">{data?.max_participation_points?.toLocaleString()} pts</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-aubergine-800 text-white text-xs font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-5 w-20">Priority</th>
                  <th className="py-3.5 px-4">Event Category</th>
                  <th className="py-3.5 px-4 text-right">Participation Points</th>
                  <th className="py-3.5 px-5 text-right">Winning Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ice-silver-100 text-sm">
                {(data?.categories || []).map((row) => (
                  <tr key={row.category_id} className="hover:bg-ice-silver-50 transition-colors">
                    <td className="py-3.5 px-5 font-bold text-slate-500">{row.priority}</td>
                    <td className="py-3.5 px-4 font-bold text-aubergine-900">{row.category_name}</td>
                    <td className="py-3.5 px-4 text-right font-semibold text-slate-800">
                      {row.participation_points.toLocaleString()}
                      {row.is_patent ? ' – Filed' : ''}
                    </td>
                    <td className="py-3.5 px-5 text-right font-extrabold text-aubergine-800">
                      {row.winning_points.toLocaleString()}
                      {row.is_patent ? ' – Approved' : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card-surface p-6 bg-white">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-aubergine-800 flex items-center gap-2 mb-3">
            <Info className="w-4 h-4 text-marigold-600" />
            Scoring & Recognition Notes
          </h2>
          <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
            {(data?.notes || []).map((note, idx) => (
              <li key={idx} className="leading-relaxed">
                {note}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </AppLayout>
  );
}
