import { MapPin, MessageSquare, FileImage, History } from 'lucide-react';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';

export default function SubmissionDetailModal({ submission, onClose }) {
  if (!submission) return null;

  return (
    <Modal
      isOpen={Boolean(submission)}
      onClose={onClose}
      title={submission.event_name}
      subtitle={`Submission ID: ${submission.submission_uid} · ${submission.semester_name}`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-ice-silver-50 border border-ice-silver-200">
          <StatusBadge status={submission.status} />
          <div className="text-right">
            <div className="text-[11px] uppercase font-bold text-slate-500">Points Awarded</div>
            <div className="text-xl font-extrabold text-aubergine-800">
              {submission.status === 'APPROVED' ? `${submission.points_awarded} pts` : 'Pending / 0 pts'}
            </div>
          </div>
        </div>

        {submission.admin_remarks && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm">
            <div className="font-bold text-amber-900 flex items-center gap-1.5 text-xs uppercase tracking-wider mb-1">
              <MessageSquare className="w-4 h-4" /> SRC Admin Remarks
            </div>
            <p className="text-amber-950">{submission.admin_remarks}</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase">Category</span>
            <p className="font-semibold text-aubergine-900">{submission.event_category_name}</p>
          </div>
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase">Event Date</span>
            <p className="font-semibold text-slate-800">{submission.event_date}</p>
          </div>
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase">Conducted By</span>
            <p className="font-semibold text-slate-800">
              {submission.conducted_by_display} – {submission.organizer_name}
            </p>
          </div>
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase">Achievement & Place</span>
            <p className="font-semibold text-slate-800">
              {submission.achievement_type_display}
              {submission.achievement_type === 'WINNING' && submission.place !== 'NA' ? ` (${submission.place_display})` : ''}
            </p>
          </div>
          {submission.other_achievement_details && (
            <div className="sm:col-span-2">
              <span className="text-xs font-bold text-slate-500 uppercase">Other Recognition Details</span>
              <p className="text-slate-700">{submission.other_achievement_details}</p>
            </div>
          )}
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase">Event Mode</span>
            <p className="font-semibold text-slate-800">{submission.event_mode_display}</p>
          </div>
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase">Location</span>
            <p className="font-semibold text-slate-800 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-aubergine-700" />
              {submission.exact_location} ({submission.location_scope_display})
            </p>
          </div>
          {submission.has_preliminary_rounds && (
            <div className="sm:col-span-2 p-3 rounded-lg bg-ice-silver-50 border border-ice-silver-200">
              <span className="text-xs font-bold text-slate-500 uppercase">
                Preliminary Rounds ({submission.preliminary_rounds_count})
              </span>
              <p className="text-slate-700 mt-1 text-xs">{submission.preliminary_rounds_description}</p>
            </div>
          )}
        </div>

        {/* Supporting Images */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {submission.certificate_url && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-600 flex items-center gap-1">
                <FileImage className="w-3.5 h-3.5" /> Certificate Photo
              </div>
              <a href={submission.certificate_url} target="_blank" rel="noreferrer">
                <img
                  src={submission.certificate_url}
                  alt="Certificate"
                  className="w-full h-44 object-cover rounded-xl border border-ice-silver-200 hover:opacity-90"
                />
              </a>
            </div>
          )}
          {submission.geotag_url && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-600 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> Geotagged Event Photo
                {submission.geotag_exif_verified && (
                  <span className="ml-auto text-[11px] text-emerald-700 font-semibold">
                    EXIF GPS: {submission.geotag_latitude}, {submission.geotag_longitude}
                  </span>
                )}
              </div>
              <a href={submission.geotag_url} target="_blank" rel="noreferrer">
                <img
                  src={submission.geotag_url}
                  alt="Geotagged Photo"
                  className="w-full h-44 object-cover rounded-xl border border-ice-silver-200 hover:opacity-90"
                />
              </a>
            </div>
          )}
        </div>

        {/* History */}
        {submission.verification_history?.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" /> Verification Timeline
            </h4>
            <div className="space-y-2">
              {submission.verification_history.map((h) => (
                <div key={h.id} className="text-xs p-2.5 rounded-lg bg-ice-silver-50 border border-ice-silver-200 flex justify-between gap-2">
                  <div>
                    <span className="font-bold text-aubergine-800">{h.action.replace(/_/g, ' ')}</span>
                    {h.remarks && <span className="text-slate-600"> — {h.remarks}</span>}
                  </div>
                  <span className="text-slate-400 shrink-0">{new Date(h.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
