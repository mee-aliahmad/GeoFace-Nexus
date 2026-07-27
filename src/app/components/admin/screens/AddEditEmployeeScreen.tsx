import React, { useState } from "react";
import { Upload, Save, X } from "lucide-react";
import { AdminButton } from "../ui/AdminButton";

interface AddEditEmployeeScreenProps {
  onBack: () => void;
}

export function AddEditEmployeeScreen({ onBack }: AddEditEmployeeScreenProps) {
  const [form, setForm] = useState({
    fullName: "", employeeId: "", email: "", phone: "",
    designation: "", department: "", password: "", status: "active",
  });

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const Field = ({ label, name, type = "text", placeholder }: any) => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input
        type={type}
        value={(form as any)[name]}
        onChange={e => set(name, e.target.value)}
        placeholder={placeholder}
        className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </div>
  );

  return (
    <div className="max-w-3xl">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-6">Employee Information</h2>
        <div className="grid grid-cols-2 gap-5">
          <Field label="Full Name" name="fullName" placeholder="Enter full name" />
          <Field label="Employee ID" name="employeeId" placeholder="e.g. EMP001" />
          <Field label="Email Address" name="email" type="email" placeholder="employee@company.com" />
          <Field label="Phone Number" name="phone" placeholder="0300-0000000" />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Designation</label>
            <select
              value={form.designation}
              onChange={e => set("designation", e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">Select designation</option>
              {["Security Guard", "Senior Guard", "Supervisor", "Field Officer", "Site Supervisor"].map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <Field label="Department / Company" name="department" placeholder="e.g. Security Operations" />
          <Field label="Password" name="password" type="password" placeholder="Set initial password" />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Account Status</label>
            <select
              value={form.status}
              onChange={e => set("status", e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* Photo Upload */}
        <div className="mt-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">Profile Photo</label>
          <div className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center hover:border-blue-300 transition-colors cursor-pointer">
            <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm text-gray-500">Click to upload or drag & drop</p>
            <p className="text-xs text-gray-400 mt-1">PNG, JPG up to 5MB</p>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6 pt-5 border-t border-gray-100">
          <AdminButton variant="outline" icon={<X className="w-4 h-4" />} onClick={onBack}>Cancel</AdminButton>
          <AdminButton variant="primary" icon={<Save className="w-4 h-4" />}>Save Employee</AdminButton>
        </div>
      </div>
    </div>
  );
}
