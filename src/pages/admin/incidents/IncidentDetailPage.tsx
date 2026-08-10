import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Image, Clock, Eye } from 'lucide-react';
import { useIncidentStore } from '@/store/incidentStore';
import { severityStyles, incidentStatusStyles, incidentStatusLabels } from './incidentDisplay';

export default function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const incident = useIncidentStore((s) => s.incidents.find((i) => i.id === id));
  const markUnderReview = useIncidentStore((s) => s.markUnderReview);
  const markResolved = useIncidentStore((s) => s.markResolved);

  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!incident) return <div className="p-6 text-center text-gray-400">Incident not found</div>;

  const act = async (next: 'under-review' | 'resolved') => {
    setError('');
    setBusy(true);
    const result = next === 'under-review'
      ? await markUnderReview(incident.id, remarks)
      : await markResolved(incident.id, remarks);
    setBusy(false);
    if (!result.success) setError(result.error || 'Could not update the incident');
  };

  return (
    <div className="max-w-3xl space-y-5">
      <button onClick={() => navigate('/admin/incidents')}
        className="text-gray-500 flex items-center gap-1 text-sm hover:text-gray-900">
        <ArrowLeft className="w-4 h-4" /> Back to Incidents
      </button>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="font-mono text-xs text-gray-500 mb-1">{incident.incidentCode ?? ''}</p>
            <h2 className="text-xl font-semibold text-gray-900">{incident.title}</h2>
            <div className="flex items-center gap-2 mt-2">
              <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border capitalize ${severityStyles[incident.severity]}`}>
                {incident.severity}
              </span>
              <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border ${incidentStatusStyles[incident.status]}`}>
                {incidentStatusLabels[incident.status] ?? incident.status}
              </span>
            </div>
          </div>
          <p className="text-sm text-gray-500 flex items-center gap-1 whitespace-nowrap">
            <Clock className="w-4 h-4" /> {incident.date} · {incident.time}
          </p>
        </div>

        {/* Reported by — same block as the leave detail screen. */}
        <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg mb-5">
          <div className="w-14 h-14 rounded-full bg-[#1E3A8A]/10 flex items-center justify-center text-[#1E3A8A] text-xl font-bold">
            {incident.employeeName?.[0] ?? '?'}
          </div>
          <div>
            <p className="font-semibold text-gray-900">{incident.employeeName}</p>
            <p className="text-sm text-gray-500">
              {incident.employeeCode ?? '-'}{incident.designation ? ` · ${incident.designation}` : ''}
            </p>
            <p className="text-sm text-gray-500">{incident.siteName ?? '-'}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-5">
          <div className="p-3 bg-gray-50 rounded-lg text-sm">
            <p className="text-gray-500">Site</p>
            <p className="font-medium text-gray-900 mt-0.5">{incident.siteName ?? '-'}</p>
          </div>
          <div className="p-3 bg-gray-50 rounded-lg text-sm">
            <p className="text-gray-500">Location</p>
            <p className="font-medium text-gray-900 mt-0.5">{incident.location || 'Not specified'}</p>
          </div>
        </div>

        <div className="mb-5">
          <p className="text-sm font-medium text-gray-700 mb-2">Incident Description</p>
          <p className="text-sm text-gray-600 leading-relaxed bg-gray-50 p-4 rounded-lg">
            {incident.description || 'No description provided.'}
          </p>
        </div>

        <div className="mb-1">
          <p className="text-sm font-medium text-gray-700 mb-2">Uploaded Evidence</p>
          {/* hasPhoto is a boolean flag only — incident photos have no storage
              table yet, so there is nothing to render thumbnails from. */}
          <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 p-6 text-center">
            <Image className="w-6 h-6 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-500">
              {incident.hasPhoto
                ? 'The reporter attached a photo, but incident image storage is not built yet.'
                : 'No evidence attached to this report.'}
            </p>
          </div>
        </div>
      </div>

      {/* Admin Response */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="font-semibold text-gray-900 mb-4">Admin Response</h3>
        {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</div>}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Admin Remarks</label>
          <textarea
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Add your remarks or investigation notes..."
            disabled={incident.status === 'resolved'}
            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none disabled:bg-gray-50"
          />
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => act('under-review')}
            disabled={busy || incident.status === 'under-review' || incident.status === 'resolved'}
            className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 flex items-center gap-2 hover:bg-gray-50 disabled:opacity-40"
          >
            <Eye className="w-4 h-4" />Mark Under Review
          </button>
          <button
            onClick={() => act('resolved')}
            disabled={busy || incident.status === 'resolved'}
            className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-40"
          >
            Mark Resolved
          </button>
        </div>
        {incident.status !== 'submitted' && (
          <p className={`mt-3 text-sm font-medium ${incident.status === 'resolved' ? 'text-green-600' : 'text-amber-600'}`}>
            Status updated to: {incidentStatusLabels[incident.status]}
            {incident.adminRemarks ? ` · ${incident.adminRemarks}` : ''}
          </p>
        )}
      </div>
    </div>
  );
}
