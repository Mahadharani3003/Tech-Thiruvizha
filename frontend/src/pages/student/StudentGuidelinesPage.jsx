import { useEffect, useState } from 'react';
import { BookOpen, Calendar } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function StudentGuidelinesPage() {
  const [guidelines, setGuidelines] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axiosClient
      .get('/guidelines/')
      .then((res) => setGuidelines(res.data || []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <AppLayout>
        <LoadingSpinner label="Loading official guidelines..." />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="card-surface p-6 bg-aubergine-800 text-white">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-marigold-500 text-aubergine-900">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold">Official Submission Guidelines</h1>
              <p className="text-sm text-aubergine-200 mt-0.5">
                Rules and eligibility criteria published by the Student Research Council (SRC)
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {guidelines.length === 0 ? (
            <div className="card-surface p-8 text-center text-sm text-slate-500 md:col-span-2">
              No guidelines published yet.
            </div>
          ) : (
            guidelines.map((g, index) => (
              <div key={g.id} className="card-surface p-5 flex gap-4 items-start">
                <span className="w-8 h-8 rounded-lg bg-aubergine-800 text-marigold-400 font-extrabold text-sm flex items-center justify-center shrink-0">
                  {index + 1}
                </span>
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-aubergine-900 text-sm">{g.title}</h3>
                    <span className="text-[11px] text-slate-400 inline-flex items-center gap-1 shrink-0">
                      <Calendar className="w-3 h-3" /> {g.effective_date}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{g.content}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  );
}
