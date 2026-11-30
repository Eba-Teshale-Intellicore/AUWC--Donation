"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@/context/auth-context";
import AuthLoading from "@/components/dashboard/ui/AuthLoading";
import DashboardShell from "@/components/dashboard/layout/DashboardShell";
import { AuthProvider } from "@/context/auth-context";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, isLoading, setAuthenticatedUser } = useAuth();

  const router = useRouter();

  const [hasTabSession, setHasTabSession] = useState<boolean | null>(null);

  // Check whether this browser tab has a valid tab marker.
  useEffect(() => {
    const tabSession = sessionStorage.getItem("staff_dashboard_session");

    setHasTabSession(tabSession === "active");
  }, []);

  // Protect the dashboard.
  useEffect(() => {
    if (hasTabSession === false) {
      setAuthenticatedUser(null);
      router.replace("/login");
      return;
    }

    if (hasTabSession === true && !isLoading && (!user || !user.is_staff)) {
      router.replace("/login");
    }
  }, [hasTabSession, user, isLoading, router, setAuthenticatedUser]);

  // Wait until both checks have completed.
  if (hasTabSession === null || isLoading) {
    return <AuthLoading />;
  }

  if (!hasTabSession || !user || !user.is_staff) {
    return null;
  }

  return (
    <DashboardShell username={user.username}>
      <AuthProvider>{children}</AuthProvider>
    </DashboardShell>
  );
}
