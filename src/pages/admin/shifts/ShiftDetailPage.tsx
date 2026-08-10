import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin, User, Bell, Edit, FileText } from 'lucide-react';
import { useShiftStore } from '@/store/shiftStore';
import { useSiteStore } from '@/store/siteStore';
import { GeofenceMap } from '@/components/GeofenceMap';

const statusColors: Record<string, string> = {
  active: 'bg-green-50 text-green-600',
  upcoming: 'bg-blue-50 text-blue-600',
  completed: 'bg-gray-100 text-gray-500',
  missed: 'bg-red-50 text-red-500',
  cancelled: 'bg-gray-100 text-gray-500',
};

/** Admin view of one shift — the target of the table's eye icon. */
export default function AdminShiftDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const shift = useShiftStore((s) => (id ? s.getShiftById(id) : undefined));
  const site = useSiteStore((s) => (shift ? s.getById(shift.siteId) : undefined));

  if (!shift) return <div className="p-6 text-center text-gray-400">Shift not found</div>;

  const facts = [
    { icon: User, label: 'Employee', value: shift.employeeName },
    { icon: MapPin, label: 'Site', value: shift.siteName },
    { icon: Clock, label: 'Date', value: shift.date },
    { icon: Clock, label: 'Time', value: `${shift.startTime} – ${shift.endTime}` },
    { icon: Clock, label: 'Total Hours', value: `${shift.totalHours}h` },
    { icon: Bell, label: 'Alerts', value: `${shift.alertCount}` },
  ];

  return (
    <div>
      <button onClick={() => navigate('/admin/shifts')} className="text-gray-500 mb-4 flex items-center gap-1 text-sm hover:text-gray-900">
        <ArrowLeft className="w-4 h-4" /> Back to Shifts
      </button>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <p className="font-mono text-xs text-gray-500">{shift.shiftCode}</p>
              <h2 className="text-lg font-bold text-gray-900">{shift.employeeName}</h2>
            </div>
            <span className={`px-2.5 py-1 text-xs font-semibold rounded capitalize ${statusColors[shift.status]}`}>
              {shift.status}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <Icon className="w-4 h-4 text-[#1E3A8A]" />
                <div>
                  <p className="text-[10px] text-gray-500 uppercase">{label}</p>
                  <p className="text-sm font-medium text-gray-900">{value}</p>
                </div>
              </div>
            ))}
          </div>

          {shift.notes && (
            <div className="mt-4 flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
              <FileText className="w-4 h-4 text-[#1E3A8A] mt-0.5" />
              <div>
                <p className="text-[10px] text-gray-500 uppercase">Notes</p>
                <p className="text-sm text-gray-900">{shift.notes}</p>
              </div>
            </div>
          )}

          <button
            onClick={() => navigate(`/admin/shifts/edit/${shift.id}`)}
            className="mt-5 px-4 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-[#1E3A8A]/90"
          >
            <Edit className="w-4 h-4" />Edit Shift
          </button>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 h-fit">
          <h3 className="font-semibold text-gray-900 mb-4">Site Geofence</h3>
          {site ? (
            <GeofenceMap
              latitude={site.latitude}
              longitude={site.longitude}
              radius={site.radius}
              label={site.name}
              className="w-full aspect-square"
            />
          ) : (
            <div className="rounded-xl bg-gray-100 p-4 text-sm text-gray-500">
              Site coordinates unavailable.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
