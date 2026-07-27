import React, { useState } from "react";
import { MapPin, Save, X } from "lucide-react";
import { AdminButton } from "../ui/AdminButton";

export function AddEditSiteScreen({ onBack }: { onBack: () => void }) {
  const [form, setForm] = useState({ name: "", address: "", lat: "", lng: "", radius: "100", supervisor: "", status: "active" });
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const Field = ({ label, name, type = "text", placeholder }: any) => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input type={type} value={(form as any)[name]} onChange={e => set(name, e.target.value)} placeholder={placeholder}
        className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
    </div>
  );

  const radius = parseFloat(form.radius) || 100;

  return (
    <div className="max-w-4xl">
      <div className="grid grid-cols-2 gap-6">
        {/* Form */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Site Information</h2>
          <Field label="Site Name" name="name" placeholder="e.g. City Bank HQ" />
          <Field label="Site Address" name="address" placeholder="Full address" />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Latitude" name="lat" placeholder="e.g. 31.5204" />
            <Field label="Longitude" name="lng" placeholder="e.g. 74.3587" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Geofence Radius (meters)</label>
            <input type="range" min="50" max="500" step="10" value={form.radius} onChange={e => set("radius", e.target.value)}
              className="w-full accent-[#1E3A8A]" />
            <div className="flex justify-between text-xs text-gray-500 mt-1"><span>50m</span><span className="font-semibold text-[#1E3A8A]">{form.radius}m</span><span>500m</span></div>
          </div>
          <Field label="Site Supervisor / Contact Person" name="supervisor" placeholder="Contact name or phone" />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Site Status</label>
            <select value={form.status} onChange={e => set("status", e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <AdminButton variant="outline" icon={<X className="w-4 h-4" />} onClick={onBack}>Cancel</AdminButton>
            <AdminButton variant="primary" icon={<Save className="w-4 h-4" />}>Save Site</AdminButton>
          </div>
        </div>

        {/* Map Preview */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Geofence Preview</h3>
          <div className="relative bg-gray-100 rounded-xl overflow-hidden" style={{ aspectRatio: "1/1" }}>
            {/* Simple static map placeholder */}
            <div className="absolute inset-0 bg-gradient-to-br from-green-100 to-blue-100 flex items-center justify-center">
              <div className="relative flex items-center justify-center">
                {/* Geofence circle */}
                <div className="absolute rounded-full border-2 border-[#1E3A8A] border-dashed bg-[#1E3A8A]/5"
                  style={{ width: `${Math.min(radius * 0.8, 240)}px`, height: `${Math.min(radius * 0.8, 240)}px` }} />
                {/* Pin */}
                <div className="relative z-10 flex flex-col items-center">
                  <div className="w-8 h-8 bg-[#1E3A8A] rounded-full flex items-center justify-center shadow-lg">
                    <MapPin className="w-4 h-4 text-white" />
                  </div>
                  <div className="w-1 h-3 bg-[#1E3A8A]" />
                </div>
              </div>
            </div>
            <div className="absolute bottom-3 left-3 bg-white/90 px-3 py-1.5 rounded-lg text-xs font-medium text-gray-700 shadow">
              Radius: {form.radius}m
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-3 text-center">Enter coordinates above to set the geofence location</p>
        </div>
      </div>
    </div>
  );
}
