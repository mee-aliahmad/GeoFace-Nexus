import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle, XCircle, Clock, User, Building, Camera, X, ZoomIn, AlertTriangle } from 'lucide-react';
import { api, fetchBlobUrl } from '@/lib/api';
import { attendanceStatusStyles, VerifBadge } from './attendanceDisplay';

interface TimelineEvent {
  time: string;
  event: string;
  detail: string;
  ok: boolean;
  hasPicture: boolean;
  pictureType: string | null;
  /** Authorised API path for the capture — not a public URL. */
  pictureUrl: string | null;
  /** The employee's enrolled reference photo, for side-by-side comparison. */
  referenceUrl: string | null;
  /** Seeded demo capture: a generated placeholder, not a photo of anyone. */
  pictureSynthetic: boolean;
  matchScore: number | null;
}

interface AttendanceDetail {
  id: string;
  employeeName: string | null;
  employeeCode: string | null;
  designation: string | null;
  phone: string | null;
  siteName: string | null;
  siteAddress: string | null;
  siteRadius: number | null;
  date: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  totalHours: number | null;
  locationVerified: boolean | null;
  faceVerified: boolean | null;
  livenessVerified: boolean | null;
  matchScore: number | null;
  status: string;
  timeline: TimelineEvent[];
  missedAlerts: number;
}

const pictureColors: Record<string, { bg: string; label: string; accent: string }> = {
  'check-in': { bg: 'from-green-100 to-green-50', label: 'Check-In', accent: 'text-green-700 bg-green-100 border-green-200' },
  'check-out': { bg: 'from-blue-100 to-blue-50', label: 'Check-Out', accent: 'text-blue-700 bg-blue-100 border-blue-200' },
  alert: { bg: 'from-amber-100 to-amber-50', label: 'Alert Response', accent: 'text-amber-700 bg-amber-100 border-amber-200' },
};

/** Loads one protected image and revokes its object URL on unmount. */
function useEvidenceImage(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setUrl(null);
    setError(null);
    if (!path) return;
    let objectUrl: string | null = null;
    let cancelled = false;

    void fetchBlobUrl(path).then((result) => {
      if (cancelled) {
        // Resolved after unmount — revoke immediately or the blob leaks.
        if (result.data) URL.revokeObjectURL(result.data);
        return;
      }
      if (result.success && result.data) {
        objectUrl = result.data;
        setUrl(result.data);
      } else {
        setError(result.error ?? 'Could not load image');
      }
    });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);

  return { url, error };
}

function PictureModal({
  event, onClose,
}: { event: TimelineEvent | null; onClose: () => void }) {
  const capture = useEvidenceImage(event?.pictureUrl);
  const reference = useEvidenceImage(event?.referenceUrl);

  if (!event) return null;
  const cfg = pictureColors[event.pictureType ?? 'check-in'] ?? pictureColors['check-in'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white">
          <div>
            <p className="font-semibold text-gray-900 text-sm">{event.event}</p>
            <p className="text-xs text-gray-500 mt-0.5">Captured at {event.time}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className={`relative bg-gradient-to-br ${cfg.bg} flex flex-col items-center justify-center`} style={{ height: 280 }}>
          <div className="relative flex items-center justify-center">
            {capture.url ? (
              <img
                src={capture.url}
                alt={`${event.event} capture`}
                className="w-44 h-56 object-cover rounded-xl border-4 border-white shadow-lg bg-white"
              />
            ) : (
              <div className="w-44 h-56 rounded-xl border-4 border-dashed border-gray-300 flex items-center justify-center bg-white/60">
                <div className="flex flex-col items-center gap-2 text-gray-400 px-4 text-center">
                  <User className="w-14 h-14" />
                  <p className="text-xs">{capture.error ?? 'Loading capture...'}</p>
                </div>
              </div>
            )}
            {['-top-2 -left-2', '-top-2 -right-2', '-bottom-2 -left-2', '-bottom-2 -right-2'].map((pos) => (
              <div key={pos} className={`absolute ${pos} w-4 h-4 border-2 border-[#1E3A8A] rounded-sm`} />
            ))}
          </div>
          <div className={`absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-semibold border ${cfg.accent}`}>
            {cfg.label} · {event.time}
          </div>
        </div>

        {event.pictureSynthetic && (
          // Seeded rows exist so the screen has something to show. Saying so is
          // the difference between demo data and a fabricated record.
          <div className="mx-5 mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <p className="text-[11px] text-amber-800">
              Generated placeholder from the demo seed — not a photograph of anyone.
              Real check-ins store the frame the camera captured.
            </p>
          </div>
        )}

        <div className="px-5 py-4 space-y-3">
          {reference.url && (
            <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-3">
              <img
                src={reference.url}
                alt="Enrolled reference"
                className="w-14 h-16 object-cover rounded-lg border border-gray-200"
              />
              <div>
                <p className="text-xs font-semibold text-gray-900">Enrolled reference</p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  The photo this capture was matched against.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {([
              ['Match Distance', event.matchScore != null ? event.matchScore.toFixed(3) : 'Not recorded'],
              ['Captured', event.time],
            ] as const).map(([k, v]) => (
              <div key={k} className="bg-gray-50 rounded-lg px-3 py-2">
                <p className="text-xs text-gray-500">{k}</p>
                <p className="text-xs font-semibold text-gray-900 mt-0.5">{v}</p>
              </div>
            ))}
          </div>
          <button onClick={onClose} className="w-full mt-1 py-2.5 bg-[#1E3A8A] text-white rounded-xl text-sm font-medium hover:bg-[#1E3A8A]/90 transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AttendanceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [record, setRecord] = useState<AttendanceDetail | null>(null);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState<TimelineEvent | null>(null);

  useEffect(() => {
    // Fetched directly: the timeline is assembled server-side from the day's
    // marks and alerts, so it is not part of the list payload.
    if (!id) return;
    void api.get<AttendanceDetail>(`/attendance/${id}`).then((result) => {
      if (result.success && result.data) setRecord(result.data);
      else setError(result.error ?? 'Could not load this record');
    });
  }, [id]);

  if (error) return <div className="p-6 text-center text-gray-400">{error}</div>;
  if (!record) return <div className="p-6 text-center text-gray-400">Loading...</div>;

  const checks = [
    { label: 'Location Verification', value: record.locationVerified, fail: 'Outside Geofence',
      detail: record.siteRadius ? `Geofence radius ${record.siteRadius}m` : 'No geofence configured' },
    { label: 'Face Recognition', value: record.faceVerified, fail: 'Face Not Matched',
      detail: record.matchScore != null ? `Match distance ${record.matchScore.toFixed(3)}` : 'No score recorded' },
    { label: 'Liveness Detection', value: record.livenessVerified, fail: 'Liveness Failed',
      detail: 'Reported by the device, re-checked on the server' },
  ];

  return (
    <div className="max-w-4xl space-y-6">
      <button onClick={() => navigate('/admin/attendance')}
        className="text-gray-500 flex items-center gap-1 text-sm hover:text-gray-900">
        <ArrowLeft className="w-4 h-4" /> Back to Attendance
      </button>

      <div className="grid grid-cols-3 gap-5">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2"><User className="w-4 h-4" /> Employee</h3>
          <div className="flex flex-col items-center gap-2 mb-4">
            <div className="w-16 h-16 rounded-full bg-[#1E3A8A]/10 flex items-center justify-center text-[#1E3A8A] text-xl font-bold">
              {record.employeeName?.[0] ?? '?'}
            </div>
            <p className="font-semibold text-gray-900">{record.employeeName}</p>
            <p className="text-sm text-gray-500">
              {record.employeeCode ?? '-'}{record.designation ? ` · ${record.designation}` : ''}
            </p>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">Phone</span><span>{record.phone ?? '-'}</span></div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Status</span>
              <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border capitalize ${attendanceStatusStyles[record.status] ?? ''}`}>
                {record.status}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2"><Building className="w-4 h-4" /> Site</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">Site</span><span className="font-medium text-right">{record.siteName ?? '-'}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Address</span><span className="text-right text-xs">{record.siteAddress ?? '-'}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Radius</span><span>{record.siteRadius != null ? `${record.siteRadius}m` : '-'}</span></div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500">Location</span>
              <VerifBadge value={record.locationVerified} failLabel="Outside Geofence" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2"><Clock className="w-4 h-4" /> Shift</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">Date</span><span>{record.date}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Check-In</span><span className="font-medium text-green-600">{record.checkInTime ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Check-Out</span><span className="font-medium text-green-600">{record.checkOutTime ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Total Hours</span><span className="font-bold">{record.totalHours != null ? `${record.totalHours}h` : '—'}</span></div>
            <div className="flex justify-between">
              <span className="text-gray-500">Missed Alerts</span>
              <span className={record.missedAlerts > 0 ? 'text-red-600 font-medium' : 'text-gray-900'}>{record.missedAlerts}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="font-semibold text-gray-900 mb-4">Verification Results</h3>
        <div className="grid grid-cols-3 gap-4">
          {checks.map((v) => {
            const empty = v.value === null || v.value === undefined;
            const passed = v.value === true;
            return (
              <div key={v.label} className={`p-4 rounded-lg border flex flex-col gap-2 ${empty ? 'bg-gray-50 border-gray-200' : passed ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                {empty ? <Clock className="w-5 h-5 text-gray-400" />
                  : passed ? <CheckCircle className="w-5 h-5 text-green-600" />
                  : <XCircle className="w-5 h-5 text-red-600" />}
                <p className="text-sm font-medium text-gray-900">{v.label}</p>
                <p className="text-xs text-gray-500">{empty ? 'Never attempted' : v.detail}</p>
                <VerifBadge value={v.value} failLabel={v.fail} />
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="font-semibold text-gray-900 mb-5">Attendance Timeline</h3>
        {record.timeline.length === 0 ? (
          <p className="text-sm text-gray-400">No events recorded for this day.</p>
        ) : (
          <div className="relative">
            <div className="absolute left-4 top-0 bottom-0 w-px bg-gray-200" />
            <div className="space-y-0">
              {record.timeline.map((t, i) => (
                <div key={i} className="flex gap-4 relative pb-5 last:pb-0">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 z-10 ${t.ok ? 'bg-green-100' : 'bg-red-100'}`}>
                    {t.ok ? <CheckCircle className="w-4 h-4 text-green-600" /> : <XCircle className="w-4 h-4 text-red-600" />}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center flex-wrap gap-x-3 gap-y-1">
                      <p className="text-sm font-semibold text-gray-900">{t.event}</p>
                      <span className="text-xs text-gray-400">{t.time}</span>
                      {t.hasPicture && (
                        <button
                          onClick={() => setViewing(t)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#1E3A8A]/30 bg-[#1E3A8A]/5 text-[#1E3A8A] text-xs font-medium hover:bg-[#1E3A8A]/10 transition-colors"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          View Picture
                          <ZoomIn className="w-3 h-3 opacity-60" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{t.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <PictureModal event={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
