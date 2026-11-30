"use client";

import { useAuth } from "@/context/auth-context";

import WelcomeSection from "@/components/dashboard/overview/WelcomeSection";
import StatisticsGrid from "@/components/dashboard/overview/StatisticsGrid";

export default function DashboardPage() {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <div className="space-y-6">
      <WelcomeSection username={user.username} />

      <StatisticsGrid />
    </div>
  );
}
