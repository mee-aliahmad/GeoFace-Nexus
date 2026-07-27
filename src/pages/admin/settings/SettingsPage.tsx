import { Settings, Bell, Shield, Clock, Globe, Database, Save } from 'lucide-react';
import { APP_VERSION } from '@/constants';

export default function SettingsPage() {
  return (
    <div className="max-w-3xl space-y-6">
      {[
        { icon: Bell, title: 'Notification Settings', items: [{ label: 'Email Notifications', desc: 'Receive email alerts for critical events', toggle: true }, { label: 'Push Notifications', desc: 'Browser push for session alerts and incidents', toggle: true }, { label: 'Daily Digest', desc: 'Receive daily summary email', toggle: false }] },
        { icon: Shield, title: 'Security Settings', items: [{ label: 'Two-Factor Authentication', desc: 'Extra layer of security for admin login', toggle: false }, { label: 'Session Timeout', desc: '30 minutes of inactivity', toggle: true }] },
        { icon: Clock, title: 'Alert Configuration', items: [{ label: 'Default Response Time', desc: '10 minutes', toggle: true }, { label: 'Auto-Miss Timer', desc: 'Automatically mark alerts as missed after deadline', toggle: true }] },
        { icon: Globe, title: 'Geofence Settings', items: [{ label: 'Default Geofence Radius', desc: '100 meters', toggle: true }, { label: 'High-Accuracy GPS', desc: 'Require high-accuracy location for check-in', toggle: true }] },
      ].map(({ icon: Icon, title, items }) => (
        <div key={title} className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2"><Icon className="w-5 h-5 text-[#1E3A8A]" />{title}</h3>
          <div className="space-y-4">{items.map(({ label, desc, toggle }) => (
            <div key={label} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div><p className="text-sm font-medium text-gray-900">{label}</p><p className="text-xs text-gray-500">{desc}</p></div>
              <button className={`w-11 h-6 rounded-full transition-colors relative ${toggle ? 'bg-[#1E3A8A]' : 'bg-gray-300'}`}><span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${toggle ? 'left-5.5' : 'left-0.5'}`} /></button>
            </div>
          ))}</div>
        </div>
      ))}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2"><Database className="w-5 h-5 text-[#1E3A8A]" />System Info</h3>
        <div className="grid grid-cols-2 gap-3">{[{ label: 'Application', value: 'GeoFace Nexus' }, { label: 'Version', value: APP_VERSION }, { label: 'Environment', value: 'Development (Mock Data)' }, { label: 'Backend', value: 'Not Connected — Placeholder' }].map(({ label, value }) => <div key={label} className="p-3 bg-gray-50 rounded-lg"><p className="text-xs text-gray-500">{label}</p><p className="text-sm font-medium text-gray-900">{value}</p></div>)}</div>
      </div>
      <div className="flex justify-end"><button className="px-4 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-[#1E3A8A]/90"><Save className="w-4 h-4" />Save Settings</button></div>
    </div>
  );
}
