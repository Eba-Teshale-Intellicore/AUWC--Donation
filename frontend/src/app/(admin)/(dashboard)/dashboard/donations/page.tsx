"use client";

import api from "@/lib/axios";
import {
  Activity,
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  HandshakeIcon,
  Mail,
  Phone,
  RefreshCw,
  Search,
  WalletIcon,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState, useEffect, useCallback, useMemo } from "react";
import { toast } from "sonner";

type DonationStatus = "PENDING" | "PAID" | "FAILED" | "CANCELLED";

interface Donation {
  id: string;
  reference: string;

  firstName: string;
  lastName: string;

  email: string;
  phoneNumber: string;

  amount: string;
  currency: string;

  status: DonationStatus;
  receipt_url: string;
  payment_method: string;

  created_at: string;
  updated_at: string;
}

interface DonationDetail extends Donation {
  chapa_tx_ref: string | null;
}

interface PaginationDonationResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: Donation[];
}

interface DonationSummary {
  total_donations: number;

  paid_donations: number;
  pending_donations: number;
  failed_donations: number;
  cancelled_donations: number;

  currency: string;

  paid_amount: string;
  pending_amount: string;
  failed_amount: string;
  cancelled_amount: string;

  last_donation_at: string | null;
}

const PAGE_SIZE = 20;

function formatAmount(amount: string | number) {
  return Number(amount).toLocaleString("en-ET", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getStatusClass(status: DonationStatus) {
  switch (status) {
    case "PAID":
      return "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300";

    case "PENDING":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300";

    case "FAILED":
      return "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300";

    case "CANCELLED":
      return "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300";

    default:
      return "bg-zinc-100 text-zinc-600";
  }
}

export default function DonationPage() {
  // Donation Data
  const [donations, setDonations] = useState<Donation[]>([]);
  const [summary, setSummary] = useState<DonationSummary | null>(null);

  // Loading state
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSummaryLoading, setIsSummaryLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Search and filter state
  const [search, setSearch] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [ordering, setOrdering] = useState("-created_at");

  // Pagination state
  const [page, setPage] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const firstRecord = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastRecord = Math.min(page * PAGE_SIZE, totalCount);

  // Donation Detail
  const [selectedDonation, setSelectedDonation] =
    useState<DonationDetail | null>(null);

  const [isDetailLoading, setIsDetailLoading] = useState<boolean>(false);

  // Error state
  const [error, setError] = useState<string | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  // DEBOUNCE SEARCH

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);

    return () => window.clearTimeout(timer);
  }, [search]);
  // load Donations and Summary data from the API
  const loadDonations = useCallback(async () => {
    // Defer state updates beyond the synchronous effect call.
    await Promise.resolve();

    setIsLoading(true);
    setError(null);

    try {
      const params: Record<string, string | number> = {
        page,
        page_size: PAGE_SIZE,
        ordering,
      };

      if (debouncedSearch) {
        params.search = debouncedSearch;
      }

      if (statusFilter !== "all") {
        params.status = statusFilter;
      }

      const res = await api.get<PaginationDonationResponse>(
        "donations/manage/",
        { params },
      );

      setDonations(res.data.results);
      setTotalCount(res.data.count);
    } catch (err) {
      console.error("Donations loading error:", err);

      const message = "Failed to load donations.";

      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [page, debouncedSearch, statusFilter, ordering]);

  useEffect(() => {
    void loadDonations();
  }, [loadDonations]);

  const loadSummary = useCallback(async () => {
    // Defer state updates beyond the synchronous effect call.
    await Promise.resolve();

    setIsSummaryLoading(true);
    setSummaryError(null);

    try {
      const res = await api.get<DonationSummary>("donations/manage/summary/");

      setSummary(res.data);
    } catch (err) {
      console.error("Summary loading error:", err);

      const message = "Failed to load donation summary.";

      setSummaryError(message);
      toast.error(message);
    } finally {
      setIsSummaryLoading(false);
    }
  }, []);
  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleViewDetails = async (id: string) => {
    setIsDetailLoading(true);
    setSelectedDonation(null);

    try {
      const res = await api.get<DonationDetail>(`donations/manage/${id}/`);

      setSelectedDonation(res.data);
    } catch (err) {
      console.error("Donation detail error:", err);

      toast.error("Failed to load donation details.");
    } finally {
      setIsDetailLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);

    try {
      await Promise.all([loadDonations(), loadSummary()]);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Summary card
  const summaryCards = useMemo(() => {
    if (!summary) return [];

    return [
      {
        title: "Total Donations",
        value: summary.total_donations.toLocaleString(),
        description: "All donations recorded",
        icon: HandshakeIcon,
        iconClass: "text-[#A56BB8]",
      },
      {
        title: "Paid Donations",
        value: summary.paid_donations.toLocaleString(),
        description: "Verified and completed donations",
        icon: CheckCircle2,
        iconClass: "text-[#4CAF50]",
      },
      {
        title: "Pending Donations",
        value: summary.pending_donations.toLocaleString(),
        description: "Awaiting payment verification",
        icon: Clock3,
        iconClass: "text-[#FF9800]",
      },
      {
        title: "Total Collected",
        value: `${summary.currency} ${formatAmount(summary.paid_amount)}`,
        description: "Confirmed donations only",
        icon: WalletIcon,
        iconClass: "text-[#2196F3]",
      },
    ];
  }, [summary]);

  // ==========================================
  // STYLES
  // ==========================================
  const inputClass =
    "w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#A56BB8] focus:ring-2 focus:ring-[#A56BB8]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:placeholder:text-zinc-500";

  const buttonClass =
    "inline-flex items-center justify-center gap-2 rounded-xl border border-[#A56BB8] bg-[#A56BB8] px-4 py-3 text-sm font-bold text-white transition hover:border-[#89539F] hover:bg-[#89539F] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";

  //
  return (
    <div className="space-y-8">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
            Donations Management
          </h1>

          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Monitor donations, payment activity, and fundraising progress.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={isLoading || isRefreshing}
          className={buttonClass}
        >
          <RefreshCw size={16} className={isRefreshing ? "animate-spin" : ""} />
          Refresh
        </button>
      </section>
      {/* Summary Section */}
      <section className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {isSummaryLoading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="animate-pulse rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="h-4 w-28 rounded bg-zinc-200 dark:bg-zinc-700" />
              <div className="mt-5 h-8 w-32 rounded bg-zinc-200 dark:bg-zinc-700" />
              <div className="mt-4 h-3 w-36 rounded bg-zinc-100 dark:bg-zinc-800" />
            </div>
          ))
        ) : summary ? (
          summaryCards.map((card, index) => {
            const Icon = card.icon;
            return (
              <div
                key={index}
                className="rounded-xl border border-zinc-200 bg-white p-4 sm:col-span-1 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    {card.title}
                  </p>
                  <Icon size={22} className={card.iconClass} />
                </div>
                <h2 className="mt-4 break-words text-3xl font-bold text-zinc-900 dark:text-white">
                  {card.value}
                </h2>
                <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                  {card.description}
                </p>
              </div>
            );
          })
        ) : (
          <div className="col-span-full rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
            {summaryError || "Statistics are unavailable."}
          </div>
        )}
      </section>
      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-5 flex items-center gap-2">
          <Activity size={19} className="text-zinc-500" />

          <h2 className="font-semibold text-zinc-900 dark:text-white">
            Payment Status Overview
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Paid</p>
            <p className="mt-1 text-lg font-bold text-green-600">
              {summary?.paid_donations.toLocaleString() ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Pending</p>
            <p className="mt-1 text-lg font-bold text-yellow-500">
              {summary?.pending_donations.toLocaleString() ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Failed</p>
            <p className="mt-1 text-lg font-bold text-red-600">
              {summary?.failed_donations.toLocaleString() ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Canceled</p>
            <p className="mt-1 text-lg font-bold text-red-600">
              {summary?.cancelled_donations.toLocaleString() ?? 0}
            </p>
          </div>
        </div>
      </section>
      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-3 border-b border-zinc-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-zinc-800">
          <div>
            <h2 className="font-semibold text-zinc-900 dark:text-white">
              Donation Directory
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              {totalCount.toLocaleString()} donation record(s) found
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading || isRefreshing}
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
        <div className="space-y-4 border-b border-zinc-200 p-4 sm:p-5 dark:border-zinc-800">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              />

              <input
                type="search"
                id="donation-search"
                name="donation-search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by name, email, phone, or reference..."
                aria-label="Search donations"
                className={inputClass + " pl-10"}
              />
            </div>
          </div>
          {/* Status Filter */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              id="donation-status-filter"
              name="status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none focus:border-[#A56BB8] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white sm:w-48"
            >
              <option value="all">All Statuses</option>
              <option value="PAID">Paid</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            {/* ORDERING */}
            <select
              id="donation-ordering"
              name="ordering"
              value={ordering}
              onChange={(e) => {
                setOrdering(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none focus:border-[#A56BB8] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white sm:w-48"
            >
              <option value="-created_at">Newest First</option>
              <option value="created_at">Oldest First</option>
              <option value="-amount">Highest Amount</option>
              <option value="amount">Lowest Amount</option>
              <option value="first_name">A-Z</option>
              <option value="status">Payment Status</option>
            </select>
          </div>
        </div>
        {error && (
          <div className="mx-4 mb-4 flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:mx-5 sm:flex-row sm:items-center sm:justify-between dark:border-red-900 dark:bg-red-950 dark:text-red-300">
            <span className="break-words">
              <AlertCircle size={16} />
              {error}
            </span>
            <button
              type="button"
              onClick={() => void loadDonations()}
              disabled={isLoading}
              className="w-fit font-semibold underline disabled:opacity-50"
            >
              Try again
            </button>
          </div>
        )}
        {/* Mobile View: Below sm (640px) */}
        <div className="space-y-3 p-4 sm:hidden">
          {isLoading ? (
            <div className="py-10 text-center text-sm text-zinc-500">
              Loading donations...
            </div>
          ) : error ? (
            <div className="py-10 text-center text-sm text-red-500">
              Donation data is currently unavailable. Please try again later.
            </div>
          ) : donations.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-500">
              No donations found.
            </div>
          ) : (
            donations.map((d) => (
              <div
                key={d.id}
                className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-zinc-900 dark:text-white">
                      {d.firstName} {d.lastName}
                    </h3>

                    <p className="mt-1 truncate text-xs text-zinc-500">
                      {d.reference}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(d.status)}`}
                  >
                    {d.status}
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <div>
                    <p className="text-xs text-zinc-500">Donation Amount</p>
                    <p className="mt-1 text-lg font-bold text-zinc-900 dark:text-white">
                      {d.currency} {formatAmount(d.amount)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleViewDetails(d.id)}
                    className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 dark:border-zinc-700 dark:text-zinc-200"
                  >
                    <Eye size={15} />
                    Details
                  </button>
                </div>

                <div className="mt-3 flex items-center gap-2 text-xs text-zinc-500">
                  <CalendarDays size={14} />
                  {new Date(d.created_at).toLocaleDateString()}
                </div>
              </div>
            ))
          )}
        </div>
        {/* Tablet and Desktop View: sm and above */}
        <div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs uppercase text-zinc-500 dark:bg-zinc-800/70 dark:text-zinc-400">
                <tr>
                  <th className="px-5 py-4 font-semibold">Donor</th>

                  <th className="px-5 py-4 font-semibold">Contact</th>

                  <th className="px-5 py-4 font-semibold">Amount</th>

                  <th className="px-5 py-4 font-semibold">Status</th>

                  <th className="px-5 py-4 font-semibold">Date</th>

                  <th className="px-5 py-4 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-zinc-500"
                    >
                      Loading donations...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-zinc-500"
                    >
                      Donation data is currently unavailable.
                    </td>
                  </tr>
                ) : donations.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-zinc-500"
                    >
                      No donations found.
                    </td>
                  </tr>
                ) : (
                  donations.map((d) => (
                    <tr
                      key={d.id}
                      className="transition hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                    >
                      <td className="whitespace-nowrap px-5 py-4">
                        <div className="font-semibold text-zinc-900 dark:text-white">
                          {d.firstName} {d.lastName}
                        </div>
                        <div className="mt-1 text-xs text-zinc-500">
                          {d.reference}
                        </div>
                      </td>
                      <td className="min-w-48 px-5 py-4">
                        <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
                          <Mail size={14} className="shrink-0" />
                          <span className="truncate">{d.email}</span>
                        </div>

                        <div className="mt-1 flex items-center gap-2 text-xs text-zinc-500">
                          <Phone size={13} />
                          {d.phoneNumber || "N/A"}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 font-semibold text-zinc-900 dark:text-white">
                        {d.currency} {formatAmount(d.amount)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(d.status)}`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-zinc-500">
                        <span>
                          {new Date(d.created_at).toLocaleDateString(
                            undefined,
                            {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            },
                          )}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => void handleViewDetails(d.id)}
                          aria-label={`View donation from ${d.firstName} ${d.lastName}`}
                          className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          <Eye size={15} />
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div>
          <div className="flex flex-col gap-3 border-t border-zinc-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">
              Showing {firstRecord}–{lastRecord} of{" "}
              {totalCount.toLocaleString()} donations
            </p>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1 || isLoading}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300"
              >
                <ChevronLeft size={16} />
                Previous
              </button>

              <span className="text-sm text-zinc-600 dark:text-zinc-300">
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                disabled={page >= totalPages || isLoading}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300"
              >
                Next
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </section>
      {/* DONATION DETAIL MODAL */}
      {(isDetailLoading || selectedDonation) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedDonation(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="donation-detail-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl sm:p-7 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2
                  id="donation-detail-title"
                  className="text-lg font-bold text-zinc-900 dark:text-white"
                >
                  Donation Details
                </h2>

                <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                  Donation record information
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedDonation(null)}
                aria-label="Close donation details"
                className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X size={20} />
              </button>
            </div>

            {isDetailLoading ? (
              <div className="py-16 text-center text-sm text-zinc-500">
                Loading donation details...
              </div>
            ) : selectedDonation ? (
              <div className="mt-6 space-y-5">
                <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-800/60">
                  <p className="text-xs text-zinc-500">Donation Amount</p>

                  <p className="mt-2 text-2xl font-bold text-zinc-900 dark:text-white">
                    {selectedDonation.currency}{" "}
                    {formatAmount(selectedDonation.amount)}
                  </p>

                  <span
                    className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(selectedDonation.status)}`}
                  >
                    {selectedDonation.status}
                  </span>
                </div>

                <div>
                  <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-white">
                    Donor Information
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-zinc-500">First Name</p>
                      <p className="mt-1 break-words text-sm font-medium text-zinc-800 dark:text-zinc-200">
                        {selectedDonation.firstName}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-zinc-500">Last Name</p>
                      <p className="mt-1 break-words text-sm font-medium text-zinc-800 dark:text-zinc-200">
                        {selectedDonation.lastName}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-zinc-500">Email</p>
                      <p className="mt-1 break-all text-sm font-medium text-zinc-800 dark:text-zinc-200">
                        {selectedDonation.email}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-zinc-500">Phone Number</p>
                      <p className="mt-1 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                        {selectedDonation.phoneNumber || "N/A"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
                  <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-white">
                    Transaction Information
                  </h3>

                  <div className="space-y-3">
                    <div>
                      <p className="text-xs text-zinc-500">
                        Donation Reference
                      </p>

                      <p className="mt-1 break-all font-mono text-xs text-zinc-700 dark:text-zinc-300">
                        {selectedDonation.reference}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-zinc-500">
                        Chapa Transaction Reference
                      </p>

                      <p className="mt-1 break-all font-mono text-xs text-zinc-700 dark:text-zinc-300">
                        {selectedDonation.chapa_tx_ref || "Not available"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-500">
                        Chapa Verification
                      </p>

                      <p className="mt-1 break-all font-mono text-xs text-zinc-700 dark:text-zinc-300">
                        <Link href={selectedDonation.receipt_url}></Link>
                        {selectedDonation.receipt_url || "Not available"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-zinc-500">Created At</p>

                      <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                        {new Date(selectedDonation.created_at).toLocaleString(
                          undefined,
                          {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          },
                        )}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-zinc-500">Last Updated</p>

                      <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                        {new Date(selectedDonation.updated_at).toLocaleString(
                          undefined,
                          {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          },
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end border-t border-zinc-200 pt-4 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setSelectedDonation(null)}
                    className={buttonClass}
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
