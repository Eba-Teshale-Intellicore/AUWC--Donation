"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import Link from "next/link";
import { toast } from "sonner";
import {
  Users,
  UserPlus,
  Search,
  RefreshCw,
  ShieldCheck,
  Mail,
  AlertCircle,
} from "lucide-react";

import api from "@/lib/axios";

interface StaffMember {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  is_staff: boolean;
  date_joined: string;
  last_login: string | null;
}

interface PaginatedStaffResponse {
  count: number;
  results: StaffMember[];
}

export default function StaffPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [totalStaff, setTotalStaff] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Superuser protection.
  useEffect(() => {
    if (!authLoading && !user?.is_superuser) {
      router.replace("/dashboard");
    }
  }, [user, authLoading, router]);

  // Load staff directory.
  const loadStaff = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setStaffLoading(true);
    }

    setError(null);

    try {
      const res = await api.get<StaffMember[] | PaginatedStaffResponse>(
        "/staff/",
      );

      const data = res.data;

      if (Array.isArray(data)) {
        setStaff(data);
        setTotalStaff(data.length);
      } else {
        setStaff(data.results);
        setTotalStaff(data.count);
      }
    } catch (err) {
      console.error("Staff loading error:", err);

      const message = "Unable to load staff members. Please try again.";

      setError(message);
      toast.error(message);
    } finally {
      setStaffLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Only load staff after authentication confirms superuser access.
  useEffect(() => {
    if (!authLoading && user?.is_superuser) {
      void loadStaff();
    }
  }, [authLoading, user, loadStaff]);

  const filteredStaff = useMemo(() => {
    return staff.filter((mem) => {
      const searchValue = search.toLowerCase();

      const matchesSearch =
        mem.username.toLowerCase().includes(searchValue) ||
        mem.email.toLowerCase().includes(searchValue) ||
        mem.first_name.toLowerCase().includes(searchValue) ||
        mem.last_name.toLowerCase().includes(searchValue);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && mem.is_active) ||
        (statusFilter === "inactive" && !mem.is_active);

      return matchesSearch && matchesStatus;
    });
  }, [staff, search, statusFilter]);

  const activeStaff = staff.filter((mem) => mem.is_active).length;

  const handleRefresh = () => {
    void loadStaff(true);
  };

  if (authLoading || !user?.is_superuser) {
    return null;
  }

  // Keep your existing inputClass and buttonClass here.

  // -------------------------------------------
  // Input fields
  // -------------------------------------------

  const inputClass =
    "w-full rounded-lg border border-[#E5D5EC] bg-white px-4 py-3 pl-10 text-sm text-zinc-900 outline-none transition-all duration-200 placeholder:text-zinc-400 focus:border-[#A56BB8] focus:ring-2 focus:ring-[#A56BB8]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-[#A56BB8]";
  // -------------------------------------------
  // Primary button
  // -------------------------------------------

  const buttonClass =
    "group inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#A56BB8] bg-[#A56BB8] px-4 py-3 text-sm font-bold text-white shadow-[0_4px_20px_rgba(165,107,184,0.16)] transition-all duration-200 ease-out hover:border-[#89539F] hover:bg-[#89539F] hover:shadow-[0_6px_24px_rgba(165,107,184,0.28)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A2D8] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#0B0B0C] disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none sm:w-auto";
  return (
    <div className="space-y-8">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
            Staff Management
          </h1>

          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Manage staff accounts and their access to the platform.
          </p>
        </div>

        <Link href="/dashboard/staff/register" className={buttonClass}>
          <UserPlus size={18} />
          Add Staff
        </Link>
      </section>

      {/* Statistics */}
      <section className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
        <div className="col-span-2 rounded-xl border border-zinc-200 bg-white p-4 sm:col-span-1 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Total Staff
            </p>
            <Users className="text-amber-700" size={22} />
          </div>

          <h2 className="mt-4 text-3xl break-words font-bold text-zinc-900 dark:text-white">
            {staffLoading ? "..." : totalStaff}
          </h2>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Active Staff
            </p>
            <ShieldCheck className="text-green-600" size={22} />
          </div>

          <h2 className="mt-4 text-3xl break-words font-bold text-zinc-900 dark:text-white">
            {staffLoading ? "..." : activeStaff}
          </h2>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Inactive Staff
            </p>
            <Users className="text-zinc-500" size={22} />
          </div>

          <h2 className="mt-4 text-2xl break-words font-bold text-zinc-900 sm:text-3xl dark:text-white">
            {staffLoading ? "..." : totalStaff - activeStaff}
          </h2>
        </div>
      </section>

      {/* Staff directory */}
      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-3 border-b border-zinc-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-zinc-800">
          <div>
            <h2 className="font-semibold text-zinc-900 dark:text-white">
              Staff Directory
            </h2>

            <p className="mt-1 text-xs text-zinc-500">
              {filteredStaff.length} staff member(s) found
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={staffLoading || isRefreshing}
            className={buttonClass}
          >
            <RefreshCw
              size={16}
              className={isRefreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {/* Search and filters */}
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
          {/* Search Input */}
          <div className="relative min-w-0 flex-1">
            <Search
              size={18}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
            />

            <input
              type="search"
              id="staff-search"
              name="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, username, or email..."
              aria-label="Search staff members"
              className={inputClass}
            />
          </div>

          {/* Status Filter */}
          <div className="w-full sm:w-48">
            <select
              id="staff-status"
              name="status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter staff by status"
              className="w-full rounded-lg border border-[#E5D5EC] bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition-all duration-200 focus:border-[#A56BB8] focus:ring-2 focus:ring-[#A56BB8]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:focus:border-[#A56BB8]"
            >
              <option value="all">All Staff</option>
              <option value="active">Active Staff</option>
              <option value="inactive">Inactive Staff</option>
            </select>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mx-4 mb-4 flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:mx-5 sm:flex-row sm:items-center sm:justify-between dark:border-red-900 dark:bg-red-950 dark:text-red-300">
            <span className="break-words">
              <AlertCircle size={16} />
              {error}
            </span>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={staffLoading || isRefreshing}
              className="w-fit shrink-0 font-semibold underline disabled:opacity-50"
            >
              Try again
            </button>
          </div>
        )}

        {/* Mobile View: Below sm (640px) */}
        <div className="space-y-3 p-4 sm:hidden">
          {staffLoading ? (
            <div className="py-10 text-center text-sm text-zinc-500">
              Loading staff members...
            </div>
          ) : error ? (
            <div className="py-10 text-center text-sm text-zinc-500">
              Staff data is currently unavailable.
            </div>
          ) : filteredStaff.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-500">
              No staff members found.
            </div>
          ) : (
            filteredStaff.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                {/* Staff Information */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-zinc-900 dark:text-white">
                      {m.first_name || m.username} {m.last_name}
                    </h3>

                    <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
                      @{m.username}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      m.is_active
                        ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300"
                        : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    {m.is_active ? "Active" : "Inactive"}
                  </span>
                </div>

                {/* Email */}
                <div className="mt-4 flex min-w-0 items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <Mail size={15} className="shrink-0 text-zinc-400" />

                  <span className="truncate text-sm text-zinc-600 dark:text-zinc-300">
                    {m.email || "No email"}
                  </span>
                </div>

                {/* Account Dates */}
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-zinc-500">Joined</p>

                    <p className="mt-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                      {new Date(m.date_joined).toLocaleDateString()}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-zinc-500">Last Login</p>

                    <p className="mt-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                      {m.last_login
                        ? new Date(m.last_login).toLocaleDateString()
                        : "Never"}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Tablet and Desktop View: sm and above */}
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs uppercase text-zinc-500 dark:bg-zinc-800/60">
              <tr>
                <th className="px-5 py-4 font-semibold">Staff Member</th>
                <th className="px-5 py-4 font-semibold">Email</th>
                <th className="px-5 py-4 font-semibold">Status</th>
                <th className="px-5 py-4 font-semibold">Joined</th>
                <th className="px-5 py-4 font-semibold">Last Login</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {staffLoading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-12 text-center text-zinc-500"
                  >
                    Loading staff members...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-12 text-center text-zinc-500"
                  >
                    Staff data is currently unavailable.
                  </td>
                </tr>
              ) : filteredStaff.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-12 text-center text-zinc-500"
                  >
                    No staff members found.
                  </td>
                </tr>
              ) : (
                filteredStaff.map((m) => (
                  <tr
                    key={m.id}
                    className="transition hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                  >
                    <td className="whitespace-nowrap px-5 py-4">
                      <div className="font-semibold text-zinc-900 dark:text-white">
                        {m.first_name || m.username} {m.last_name}
                      </div>

                      <div className="mt-1 text-xs text-zinc-500">
                        @{m.username}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-zinc-600 dark:text-zinc-300">
                      <span className="inline-flex items-center gap-2">
                        <Mail size={15} />
                        {m.email || "No email"}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          m.is_active
                            ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300"
                            : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                        }`}
                      >
                        {m.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-zinc-500">
                      {new Date(m.date_joined).toLocaleDateString()}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-zinc-500">
                      {m.last_login
                        ? new Date(m.last_login).toLocaleDateString()
                        : "Never"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
