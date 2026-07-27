import React from "react";

interface SummaryCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  color?: "blue" | "green" | "amber" | "red" | "gray";
  trend?: { value: number; label: string };
  onClick?: () => void;
}

const colorMap = {
  blue: { bg: "bg-blue-50", icon: "bg-blue-100 text-blue-600", text: "text-blue-600" },
  green: { bg: "bg-green-50", icon: "bg-green-100 text-green-600", text: "text-green-600" },
  amber: { bg: "bg-amber-50", icon: "bg-amber-100 text-amber-600", text: "text-amber-600" },
  red: { bg: "bg-red-50", icon: "bg-red-100 text-red-600", text: "text-red-600" },
  gray: { bg: "bg-gray-50", icon: "bg-gray-100 text-gray-600", text: "text-gray-600" },
};

export function SummaryCard({ title, value, icon, color = "blue", trend, onClick }: SummaryCardProps) {
  const c = colorMap[color];
  return (
    <div
      className={`bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex items-start gap-4 ${onClick ? "cursor-pointer hover:shadow-md transition-shadow" : ""}`}
      onClick={onClick}
    >
      <div className={`${c.icon} p-3 rounded-lg flex-shrink-0`}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-gray-500 truncate">{title}</p>
        <p className="text-2xl font-bold text-gray-900 mt-0.5">{value}</p>
        {trend && (
          <p className={`text-xs mt-1 ${trend.value >= 0 ? "text-green-600" : "text-red-600"}`}>
            {trend.value >= 0 ? "↑" : "↓"} {Math.abs(trend.value)}% {trend.label}
          </p>
        )}
      </div>
    </div>
  );
}
