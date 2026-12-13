import { Trophy, Medal } from 'lucide-react';

export default function LeaderboardCard({ yearLabel, entries = [], showRollNumber = false, showStats = false }) {
  return (
    <div className="card-surface overflow-hidden flex flex-col border-marigold-300">
      <div className="px-5 py-3.5 bg-gradient-to-r from-aubergine-800 via-aubergine-700 to-aubergine-800 text-white flex items-center justify-between border-b-2 border-marigold-500">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-marigold-500 text-aubergine-900">
            <Trophy className="w-4 h-4" />
          </span>
          <h3 className="font-extrabold text-sm tracking-wide">{yearLabel}</h3>
        </div>
        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-marigold-500 text-aubergine-900">
          {entries.length} {entries.length === 1 ? 'Student' : 'Students'}
        </span>
      </div>

      <div className="overflow-x-auto flex-1 bg-white">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-marigold-100/80 border-b border-marigold-200 text-[11px] font-extrabold uppercase tracking-wider text-aubergine-900">
              <th className="py-2.5 px-4 w-14">Rank</th>
              {showRollNumber && <th className="py-2.5 px-3">Roll No</th>}
              <th className="py-2.5 px-3">Student Name</th>
              <th className="py-2.5 px-3">Department</th>
              {showStats && <th className="py-2.5 px-3 text-center">1st Prizes</th>}
              <th className="py-2.5 px-4 text-right">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-marigold-100 text-sm">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={showRollNumber || showStats ? 6 : 4} className="py-8 text-center text-xs text-slate-500 bg-ice-silver-50/50">
                  No approved points recorded yet for {yearLabel}.
                </td>
              </tr>
            ) : (
              entries.map((row) => {
                const isTop3 = row.rank <= 3;
                const badgeCls =
                  row.rank === 1
                    ? 'bg-marigold-500 text-aubergine-900 ring-2 ring-marigold-300'
                    : row.rank === 2
                    ? 'bg-ice-silver-200 text-aubergine-900 ring-1 ring-ice-silver-300'
                    : row.rank === 3
                    ? 'bg-amber-600 text-white'
                    : 'bg-ice-silver-100 text-slate-600';
                return (
                  <tr
                    key={`${row.student_id}-${row.rank}`}
                    className={`transition-colors ${
                      row.rank === 1
                        ? 'bg-marigold-50/75 hover:bg-marigold-100/70'
                        : 'hover:bg-marigold-50/40'
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-extrabold ${badgeCls}`}>
                        {isTop3 && row.rank === 1 ? <Medal className="w-3.5 h-3.5" /> : row.rank}
                      </span>
                    </td>
                    {showRollNumber && (
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-700">{row.roll_number}</td>
                    )}
                    <td className="py-2.5 px-3 font-bold text-aubergine-900">
                      <div className="flex items-center gap-1.5">
                        <span>{row.student_name}</span>
                        {row.unresolved_tie && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 font-bold">
                            Tie
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs font-medium text-slate-600">
                      {row.department_code || row.department}
                    </td>
                    {showStats && (
                      <td className="py-2.5 px-3 text-center text-xs font-bold text-aubergine-800">
                        {row.first_prizes}
                      </td>
                    )}
                    <td className="py-2.5 px-4 text-right">
                      <span className="inline-block px-2.5 py-0.5 rounded-lg bg-marigold-200/70 text-aubergine-900 font-extrabold text-xs">
                        {(row.points ?? row.total_points ?? 0).toLocaleString()}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
