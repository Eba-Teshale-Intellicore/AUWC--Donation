"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { LogOut, LoaderCircle } from "lucide-react";

import { useAuth } from "@/context/auth-context";
import api, { initializeCsrf } from "@/lib/axios";

export default function LogoutButton() {
  const router = useRouter();
  const { setAuthenticatedUser } = useAuth();

  const [isLoading, setIsLoading] = useState(false);

  const handleLogout = async () => {
    if (isLoading) return;

    setIsLoading(true);

    try {
      // Initialize CSRF protection
      await initializeCsrf();

      // Logout from Django backend
      await api.post("/auth/logout/");

      // Remove this tab's session marker
      sessionStorage.removeItem("staff_dashboard_session");

      // Clear frontend authentication state
      setAuthenticatedUser(null);

      toast.success("Logged out successfully.");

      // Redirect to login
      router.replace("/login");
    } catch (error) {
      console.error("Logout error:", error);

      toast.error("Unable to complete logout.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isLoading}
      className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-700 px-5 py-3 font-bold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {isLoading ? (
        <>
          <LoaderCircle className="h-4 w-4 animate-spin" />
          Logging out...
        </>
      ) : (
        <>
          <LogOut className="h-4 w-4" />
          Logout
        </>
      )}
    </button>
  );
}
