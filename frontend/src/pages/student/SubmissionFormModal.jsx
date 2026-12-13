import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, UploadCloud } from 'lucide-react';
import axiosClient, { getApiErrorMessage } from '../../api/axiosClient';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const INITIAL_FORM = {
  contact_number_at_submission: '',
  event_name: '',
  conducted_by_type: 'COLLEGE',
  organizer_name: '',
  event_date: '',
  event_category: '',
  achievement_type: 'PARTICIPATION',
  place: 'NA',
  other_achievement_details: '',
  event_mode: 'OFFLINE',
  has_preliminary_rounds: false,
  preliminary_rounds_count: '',
  preliminary_rounds_description: '',
  location_scope: 'WITHIN_TN',
  exact_location: '',
  declaration_accepted: false,
};

export default function SubmissionFormModal({ isOpen, onClose, categories, initialData = null, onSaved }) {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const isEdit = Boolean(initialData);

  const [form, setForm] = useState(INITIAL_FORM);
  const [certFile, setCertFile] = useState(null);
  const [geotagFile, setGeotagFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setCertFile(null);
    setGeotagFile(null);
    if (initialData) {
      setForm({
        contact_number_at_submission: initialData.contact_number_at_submission || profile?.contact_number || '',
        event_name: initialData.event_name || '',
        conducted_by_type: initialData.conducted_by_type || 'COLLEGE',
        organizer_name: initialData.organizer_name || '',
        event_date: initialData.event_date || '',
        event_category: String(initialData.event_category || ''),
        achievement_type: initialData.achievement_type || 'PARTICIPATION',
        place: initialData.place || 'NA',
        other_achievement_details: initialData.other_achievement_details || '',
        event_mode: initialData.event_mode || 'OFFLINE',
        has_preliminary_rounds: Boolean(initialData.has_preliminary_rounds),
        preliminary_rounds_count: initialData.preliminary_rounds_count ? String(initialData.preliminary_rounds_count) : '',
        preliminary_rounds_description: initialData.preliminary_rounds_description || '',
        location_scope: initialData.location_scope || 'WITHIN_TN',
        exact_location: initialData.exact_location || '',
        declaration_accepted: Boolean(initialData.declaration_accepted),
      });
    } else {
      setForm({
        ...INITIAL_FORM,
        contact_number_at_submission: profile?.contact_number || '',
        event_category: categories[0] ? String(categories[0].id) : '',
      });
    }
  }, [isOpen, initialData, profile, categories]);

  const selectedCategory = useMemo(
    () => categories.find((c) => String(c.id) === String(form.event_category)),
    [categories, form.event_category]
  );

  const isFormValid = useMemo(() => {
    if (!form.contact_number_at_submission.trim()) return false;
    if (!form.event_name.trim()) return false;
    if (!form.organizer_name.trim()) return false;
    if (!form.event_date) return false;
    if (!form.event_category) return false;
    if (form.achievement_type === 'WINNING' && !selectedCategory?.is_patent) {
      if (!['FIRST', 'SECOND', 'THIRD', 'OTHERS'].includes(form.place)) return false;
      if (form.place === 'OTHERS' && !form.other_achievement_details.trim()) return false;
    }
    if (form.has_preliminary_rounds) {
      if (!form.preliminary_rounds_count || Number(form.preliminary_rounds_count) < 1) return false;
      if (!form.preliminary_rounds_description.trim()) return false;
    }
    if (!form.exact_location.trim()) return false;
    if (!isEdit && !certFile) return false;
    if (form.event_mode === 'OFFLINE' && !geotagFile && !initialData?.geotag_url) return false;
    if (!form.declaration_accepted) return false;
    return true;
  }, [form, selectedCategory, isEdit, certFile, geotagFile, initialData]);

  const updateField = (name, value) => {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'achievement_type' && value === 'PARTICIPATION') {
        next.place = 'NA';
        next.other_achievement_details = '';
      }
      if (name === 'achievement_type' && value === 'WINNING' && prev.place === 'NA') {
        next.place = selectedCategory?.is_patent ? 'NA' : 'FIRST';
      }
      if (name === 'has_preliminary_rounds' && !value) {
        next.preliminary_rounds_count = '';
        next.preliminary_rounds_description = '';
      }
      return next;
    });
  };

  const handleFileChange = (setter, file) => {
    if (!file) {
      setter(null);
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['jpg', 'jpeg', 'png'].includes(ext)) {
      setError('Invalid file format. Only JPG, JPEG, and PNG images are allowed.');
      setter(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Selected file exceeds the 5 MB size limit.');
      setter(null);
      return;
    }
    setError('');
    setter(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isFormValid) return;
    setError('');
    setSubmitting(true);

    try {
      const fd = new FormData();
      fd.append('contact_number_at_submission', form.contact_number_at_submission.trim());
      fd.append('event_name', form.event_name.trim());
      fd.append('conducted_by_type', form.conducted_by_type);
      fd.append('organizer_name', form.organizer_name.trim());
      fd.append('event_date', form.event_date);
      fd.append('event_category', form.event_category);
      fd.append('achievement_type', form.achievement_type);
      fd.append('place', form.achievement_type === 'PARTICIPATION' ? 'NA' : selectedCategory?.is_patent ? 'NA' : form.place);
      fd.append('other_achievement_details', form.other_achievement_details.trim());
      fd.append('event_mode', form.event_mode);
      fd.append('has_preliminary_rounds', String(form.has_preliminary_rounds));
      if (form.has_preliminary_rounds) {
        fd.append('preliminary_rounds_count', form.preliminary_rounds_count);
        fd.append('preliminary_rounds_description', form.preliminary_rounds_description.trim());
      }
      fd.append('location_scope', form.location_scope);
      fd.append('exact_location', form.exact_location.trim());
      fd.append('declaration_accepted', String(form.declaration_accepted));

      if (certFile) fd.append('certificate_file', certFile);
      if (form.event_mode === 'OFFLINE' && geotagFile) fd.append('geotag_photo', geotagFile);

      if (isEdit) {
        await axiosClient.patch(`/student/submissions/${initialData.id}/`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Achievement submission updated and sent for verification.');
      } else {
        const res = await axiosClient.post('/student/submissions/', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast(`Submitted successfully! ID: ${res.data.submission_uid}`);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to submit achievement. Please verify all fields.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit Submission (${initialData?.submission_uid})` : 'Add New Technical Achievement'}
      subtitle="All fields marked with * are mandatory. Points are awarded only after SRC verification."
      maxWidth="max-w-4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* A. Student Information */}
        <section className="space-y-3">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-aubergine-800 border-b border-ice-silver-200 pb-1.5">
            A. Student Information
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Student Name</label>
              <input type="text" readOnly value={profile?.full_name || ''} className="input-readonly" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Roll Number</label>
              <input type="text" readOnly value={profile?.roll_number || ''} className="input-readonly font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Year of Study</label>
              <input type="text" readOnly value={profile?.year_of_study || ''} className="input-readonly" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Department</label>
              <input type="text" readOnly value={profile?.department || ''} className="input-readonly" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Contact Number *</label>
              <input
                type="text"
                required
                value={form.contact_number_at_submission}
                onChange={(e) => updateField('contact_number_at_submission', e.target.value)}
                placeholder="10-digit mobile number"
                className="input-field"
              />
            </div>
          </div>
        </section>

        {/* B. Event Information */}
        <section className="space-y-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-aubergine-800 border-b border-ice-silver-200 pb-1.5">
            B. Event Information
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Event Name *</label>
              <input
                type="text"
                required
                value={form.event_name}
                onChange={(e) => updateField('event_name', e.target.value)}
                placeholder="e.g., Smart India Hackathon 2026"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Event Conducted By *</label>
              <div className="flex gap-4">
                {[
                  { value: 'COLLEGE', label: 'College' },
                  { value: 'COMPANY', label: 'Company / Organization' },
                ].map((opt) => (
                  <label key={opt.value} className="inline-flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="radio"
                      name="conducted_by_type"
                      checked={form.conducted_by_type === opt.value}
                      onChange={() => updateField('conducted_by_type', opt.value)}
                      className="text-aubergine-800 focus:ring-aubergine-600"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {form.conducted_by_type === 'COMPANY' ? 'Company / Organization Name *' : 'College Name *'}
              </label>
              <input
                type="text"
                required
                value={form.organizer_name}
                onChange={(e) => updateField('organizer_name', e.target.value)}
                placeholder={form.conducted_by_type === 'COMPANY' ? 'e.g., TCS / IEEE / Google' : 'e.g., PSG College of Technology'}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Event Date *</label>
              <input
                type="date"
                required
                value={form.event_date}
                onChange={(e) => updateField('event_date', e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Event Category *</label>
              <select
                required
                value={form.event_category}
                onChange={(e) => updateField('event_category', e.target.value)}
                className="input-field"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Achievement Type *</label>
              <div className="flex gap-5">
                <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    name="achievement_type"
                    checked={form.achievement_type === 'PARTICIPATION'}
                    onChange={() => updateField('achievement_type', 'PARTICIPATION')}
                  />
                  <span>{selectedCategory?.is_patent ? 'Participation (Patent Filed)' : 'Participation'}</span>
                </label>
                <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    name="achievement_type"
                    checked={form.achievement_type === 'WINNING'}
                    onChange={() => updateField('achievement_type', 'WINNING')}
                  />
                  <span>{selectedCategory?.is_patent ? 'Winning (Patent Approved)' : 'Winning'}</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Place {form.achievement_type === 'WINNING' && !selectedCategory?.is_patent ? '*' : ''}
              </label>
              {form.achievement_type === 'PARTICIPATION' || selectedCategory?.is_patent ? (
                <div className="input-readonly text-xs">
                  {selectedCategory?.is_patent && form.achievement_type === 'WINNING'
                    ? 'Approved / Granted Patent'
                    : 'Not Applicable (Participation)'}
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {[
                    { value: 'FIRST', label: '1st Prize' },
                    { value: 'SECOND', label: '2nd Prize' },
                    { value: 'THIRD', label: '3rd Prize' },
                    { value: 'OTHERS', label: 'Others' },
                  ].map((opt) => (
                    <label key={opt.value} className="inline-flex items-center gap-1.5 text-sm cursor-pointer">
                      <input
                        type="radio"
                        name="place"
                        checked={form.place === opt.value}
                        onChange={() => updateField('place', opt.value)}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {form.achievement_type === 'WINNING' && form.place === 'OTHERS' && !selectedCategory?.is_patent && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Specify Achievement * <span className="text-slate-400">({form.other_achievement_details.length}/300)</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  required
                  value={form.other_achievement_details}
                  onChange={(e) => updateField('other_achievement_details', e.target.value)}
                  placeholder="Describe the special award, consolation prize, or recognition..."
                  className="input-field"
                />
              </div>
            )}
          </div>
        </section>

        {/* C & E: Event Mode & Location */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-aubergine-800 border-b border-ice-silver-200 pb-1.5">
              C. Event Mode *
            </h4>
            <div className="flex gap-6">
              {[
                { value: 'ONLINE', label: 'Online' },
                { value: 'OFFLINE', label: 'Offline' },
              ].map((opt) => (
                <label key={opt.value} className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    name="event_mode"
                    checked={form.event_mode === opt.value}
                    onChange={() => updateField('event_mode', opt.value)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-aubergine-800 border-b border-ice-silver-200 pb-1.5">
              E. Event Location *
            </h4>
            <div className="flex gap-5 mb-2">
              {[
                { value: 'WITHIN_TN', label: 'Within Tamil Nadu' },
                { value: 'OUTSIDE_TN', label: 'Outside Tamil Nadu' },
              ].map((opt) => (
                <label key={opt.value} className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    name="location_scope"
                    checked={form.location_scope === opt.value}
                    onChange={() => updateField('location_scope', opt.value)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
            <input
              type="text"
              required
              value={form.exact_location}
              onChange={(e) => updateField('exact_location', e.target.value)}
              placeholder="Exact location (e.g., Kochi, Kerala)"
              className="input-field"
            />
          </div>
        </section>

        {/* D. Preliminary Round Details */}
        <section className="space-y-3">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-aubergine-800 border-b border-ice-silver-200 pb-1.5">
            D. Preliminary Round Details
          </h4>
          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.has_preliminary_rounds}
              onChange={(e) => updateField('has_preliminary_rounds', e.target.checked)}
              className="rounded border-slate-300 text-aubergine-800 focus:ring-aubergine-600"
            />
            <span>Does this event have preliminary rounds?</span>
          </label>

          {form.has_preliminary_rounds && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Number of Rounds *</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={form.preliminary_rounds_count}
                  onChange={(e) => updateField('preliminary_rounds_count', e.target.value)}
                  className="input-field"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Brief Explanation of Each Round *{' '}
                  <span className="text-slate-400">({form.preliminary_rounds_description.length}/500)</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  required
                  value={form.preliminary_rounds_description}
                  onChange={(e) => updateField('preliminary_rounds_description', e.target.value)}
                  placeholder="Summarize the preliminary rounds cleared..."
                  className="input-field"
                />
              </div>
            </div>
          )}
        </section>

        {/* F. Supporting Documents */}
        <section className="space-y-3">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-aubergine-800 border-b border-ice-silver-200 pb-1.5">
            F. Supporting Documents (JPG, JPEG, PNG · Max 5 MB)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-dashed border-ice-silver-300 bg-ice-silver-50/70">
              <label className="block text-xs font-bold text-aubergine-900 mb-1.5">
                1. Certificate Photo {!isEdit && '*'}
              </label>
              <input
                type="file"
                accept=".jpg,.jpeg,.png"
                onChange={(e) => handleFileChange(setCertFile, e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-aubergine-800 file:text-white hover:file:bg-aubergine-700"
              />
              {isEdit && initialData?.certificate_url && !certFile && (
                <p className="text-[11px] text-emerald-700 mt-1.5 font-medium">
                  Existing certificate attached (upload a new file to replace).
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl border border-dashed border-ice-silver-300 bg-ice-silver-50/70">
              <label className="block text-xs font-bold text-aubergine-900 mb-1.5">
                2. Geotagged Event Photo {form.event_mode === 'OFFLINE' ? '* (Required for Offline)' : '(Optional for Online)'}
              </label>
              <input
                type="file"
                accept=".jpg,.jpeg,.png"
                onChange={(e) => handleFileChange(setGeotagFile, e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-aubergine-800 file:text-white hover:file:bg-aubergine-700"
              />
              <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1">
                <UploadCloud className="w-3.5 h-3.5 text-aubergine-700 shrink-0" />
                {form.event_mode === 'OFFLINE'
                  ? 'Must include embedded EXIF GPS location metadata.'
                  : 'Not required for online events.'}
              </p>
            </div>
          </div>
        </section>

        {/* G. Declaration & Submit */}
        <section className="pt-2 border-t border-ice-silver-200 space-y-4">
          <label className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 cursor-pointer bg-marigold-50/60 p-3.5 rounded-xl border border-marigold-200">
            <input
              type="checkbox"
              checked={form.declaration_accepted}
              onChange={(e) => updateField('declaration_accepted', e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-aubergine-800 focus:ring-aubergine-600"
            />
            <span className="font-medium">
              I confirm that the information and supporting documents submitted by me are genuine and accurate.
            </span>
          </label>

          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={!isFormValid || submitting} className="btn-primary px-6">
              {submitting ? 'Submitting...' : isEdit ? 'Update & Resubmit' : 'Submit Achievement'}
            </button>
          </div>
        </section>
      </form>
    </Modal>
  );
}
