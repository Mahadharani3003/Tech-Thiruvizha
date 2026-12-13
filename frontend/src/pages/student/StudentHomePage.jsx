import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Calendar, ClipboardList, Medal, PlusCircle, Sparkles, Trophy } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import AppLayout from '../../components/AppLayout';
import LeaderboardCard from '../../components/LeaderboardCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';

const YEARS = ['I Year', 'II Year', 'III Year'];

export default function StudentHomePage() {
  const { profile } = useAuth();
  const [summary, setSummary] = useState(null);
  const [semesterBoard, setSemesterBoard] = useState(null);
  const [boardTab, setBoardTab] = useState('weekly');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [homeRes, semRes] = await Promise.all([
          axiosClient.get('/student/home-summary/'),
          axiosClient.get('/leaderboards/semester/'),
        ]);
        setSummary(homeRes.data);
        setSemesterBoard(semRes.data);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  if (loading) {
    return (
      <AppLayout>
        <LoadingSpinner label="Loading TECH THIRUVIZHA 1.0 dashboard..." />
      </AppLayout>
    );
  }

  const weekly = summary?.weekly_leaderboard;
  const myRank = summary?.my_rank;
  const counts = summary?.submission_counts || {};

  return (
    <AppLayout>
      <div className="space-y-8">
        {/* Hero Header Section */}
        <section className="card-surface overflow-hidden border-2 border-marigold-400">
          <div className="bg-gradient-to-br from-aubergine-900 via-aubergine-800 to-aubergine-700 text-white px-6 py-8 sm:px-10 sm:py-10 border-b-4 border-marigold-500">
            <div className="flex items-center justify-between gap-4 mb-6">
              <img
                src="/assets/srclogo.png"
                alt="Student Research Council"
                className="w-16 h-16 sm:w-20 sm:h-20 object-contain bg-white rounded-2xl p-1.5 shadow-md ring-2 ring-marigold-400"
              />
              <div className="text-center flex-1 px-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest bg-marigold-500 text-aubergine-900 shadow-sm mb-3">
                  <Sparkles className="w-3.5 h-3.5" /> Dr. Mahalingam College of Engineering and Technology
                </span>
                <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                  TECH THIRUVIZHA <span className="text-marigold-400">1.0</span>
                </h1>
                <p className="text-sm sm:text-base font-bold text-marigold-400 mt-1">
                  By Student Research Council
                </p>
              </div>
              <img
                src="/assets/tt1_logo.png"
                alt="Tech Thiruvizha 1.0 Logo"
                className="h-16 sm:h-20 object-contain bg-white/95 rounded-2xl px-2.5 py-1.5 shadow-md ring-2 ring-marigold-400"
              />
            </div>

            <div className="max-w-3xl mx-auto text-center space-y-2.5">
              <p className="text-base sm:text-lg font-extrabold italic text-marigold-300">
                "Every Achievement Counts. Every Effort Matters."
              </p>
              <p className="text-xs sm:text-sm text-ice-silver-100 leading-relaxed">
                Tech Thiruvizha 1.0 is the official Student Research Council initiative celebrating and recognizing students
                who actively participate in and excel across hackathons, paper presentations, conferences, project
                exhibitions, patents, and technical competitions throughout the semester.
              </p>
            </div>
          </div>

          {/* Student Personal Score & Quick Actions Strip */}
          <div className="bg-gradient-to-r from-marigold-100 via-marigold-50 to-ice-silver-50 px-6 py-5 sm:px-10 grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
            <div className="flex items-center gap-3.5">
              <div className="p-3 rounded-xl bg-marigold-500 text-aubergine-900 shadow-sm">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-aubergine-800">
                  My Semester Score
                </div>
                <div className="text-2xl font-extrabold text-aubergine-900">
                  {(myRank?.semester_points ?? 0).toLocaleString()} <span className="text-xs font-bold text-aubergine-700">pts</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="p-3 rounded-xl bg-aubergine-800 text-marigold-400 shadow-sm">
                <Medal className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-aubergine-800">
                  Current Year Rank ({profile?.year_of_study})
                </div>
                <div className="text-2xl font-extrabold text-aubergine-900">
                  {myRank?.rank ? `#${myRank.rank}` : 'Unranked'}
                  {myRank?.rank && (
                    <span className="text-xs font-semibold text-slate-600 ml-1">
                      of {myRank.total_ranked_in_year}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="p-3 rounded-xl bg-white border border-ice-silver-300 text-aubergine-800 shadow-sm">
                <ClipboardList className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-aubergine-800">
                  Submissions
                </div>
                <div className="text-sm font-extrabold text-aubergine-900 mt-0.5">
                  {counts.approved || 0} Approved · {counts.pending || 0} Pending
                </div>
              </div>
            </div>

            <div className="flex md:justify-end">
              <Link to="/student/scoreboard" className="btn-primary w-full md:w-auto shadow-md">
                <PlusCircle className="w-4 h-4" />
                Go to My Scoreboard
              </Link>
            </div>
          </div>
        </section>

        {/* Weekly & Semester Leaderboards */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold text-aubergine-900 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-marigold-600" />
                {boardTab === 'weekly' ? 'Weekly Leaderboard (Top 5 Per Year)' : 'Semester Leaderboard Rankings'}
              </h2>
              {boardTab === 'weekly' && weekly && (
                <p className="text-xs font-medium text-slate-600 flex items-center gap-1.5 mt-1">
                  <Calendar className="w-3.5 h-3.5 text-aubergine-700" />
                  Week Range: <span className="font-bold text-aubergine-800">{weekly.week_start}</span> to{' '}
                  <span className="font-bold text-aubergine-800">{weekly.week_end}</span> · Only approved achievements count
                </p>
              )}
              {boardTab === 'semester' && semesterBoard?.semester && (
                <p className="text-xs font-medium text-slate-600 mt-1">
                  Active Semester: <span className="font-bold text-aubergine-800">{semesterBoard.semester.name}</span>
                </p>
              )}
            </div>

            <div className="inline-flex rounded-xl bg-white p-1 border border-ice-silver-200 shadow-sm self-start">
              <button
                onClick={() => setBoardTab('weekly')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  boardTab === 'weekly' ? 'bg-aubergine-800 text-white' : 'text-slate-600 hover:text-aubergine-800'
                }`}
              >
                Weekly Top 5
              </button>
              <button
                onClick={() => setBoardTab('semester')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  boardTab === 'semester' ? 'bg-aubergine-800 text-white' : 'text-slate-600 hover:text-aubergine-800'
                }`}
              >
                Semester Standings
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {YEARS.map((year) => {
              const entries =
                boardTab === 'weekly'
                  ? weekly?.leaderboards?.[year] || []
                  : (semesterBoard?.leaderboards?.[year] || []).slice(0, 15);
              return (
                <LeaderboardCard
                  key={year}
                  yearLabel={year}
                  entries={entries}
                  showRollNumber={false}
                  showStats={boardTab === 'semester'}
                />
              );
            })}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
