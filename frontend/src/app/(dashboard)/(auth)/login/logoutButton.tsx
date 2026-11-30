"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import api from "@/lib/axios";

export default function LogoutButton() {
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);

  const handleLogout = async () => {
    setIsLoading(true);

    try {
      // Ensure CSRF cookie is available
      await api.get("/auth/csrf/");

      // Logout from Django
      await api.post("/auth/logout/");

      toast.success("Logged out successfully.");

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
      className="rounded-lg bg-red-700 px-5 py-3 font-bold text-white transition hover:bg-red-800 disabled:opacity-50"
    >
      {isLoading ? "Logging out..." : "Logout"}
    </button>
  );
}
