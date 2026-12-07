"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronRight,
  Loader2,
  MapPin,
  RefreshCw,
  Ticket,
  Users,
} from "lucide-react";
import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import api from "@/lib/axios";

// ============================================================
// TYPES
// ============================================================

type EventStatus = "DRAFT" | "PUBLISHED" | "CANCELLED" | "COMPLETED";

interface EventItem {
  id: string;
  title: string;
  description: string;
  location: string;
  ticketPrice: string;
  currency: string;
  capacity: number;
  startDate: string;
  endDate: string;
  salesStart: string;
  salesEnd: string;
  status: EventStatus;
}

interface TicketPackage {
  id: string;
  event: string;
  name: string;
  quantity: number;
  totalPrice: string;
  is_active: boolean;
  created_at: string;
}

interface AvailableTicket {
  ticketNumber: number;
  status: string;
}

interface OrderResponse {
  success: boolean;
  message: string;
  checkout_url?: string;
  reference?: string;
  status?: string;
  expires_at?: string;
  order?: {
    reference: string;
    status: string;
    amount: string;
    currency: string;
    quantity: number;
    expires_at: string | null;
    paid_at: string | null;
  };
}

interface TicketOrderPayload {
  package: string;
  ticketNumbers: number[];
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
}

// ============================================================
// HELPERS
// ============================================================

const inputClass =
  "w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#A56BB8] focus:ring-2 focus:ring-[#A56BB8]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white";

const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#A56BB8] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#89539F] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-5 py-3 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800";

function formatDate(value: string): string {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatMoney(amount: string | number, currency = "ETB"): string {
  const value = Number(amount);

  if (!Number.isFinite(value)) return `${amount} ${currency}`;

  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;

    if (typeof data?.message === "string") {
      return data.message;
    }

    if (typeof data?.detail === "string") {
      return data.detail;
    }

    if (typeof data === "object" && data !== null) {
      const firstValue = Object.values(data)[0];

      if (Array.isArray(firstValue) && firstValue.length > 0) {
        return String(firstValue[0]);
      }

      if (typeof firstValue === "string") {
        return firstValue;
      }
    }

    return error.message || "Something went wrong. Please try again.";
  }

  return "An unexpected error occurred.";
}

function extractResults<T>(data: unknown): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }

  if (
    typeof data === "object" &&
    data !== null &&
    "results" in data &&
    Array.isArray((data as { results: unknown }).results)
  ) {
    return (data as { results: T[] }).results;
  }

  return [];
}

// ============================================================
// MAIN PAGE
// ============================================================

export default function EventPage() {
  // ----------------------------------------------------------
  // DATA
  // ----------------------------------------------------------

  const [events, setEvents] = useState<EventItem[]>([]);
  const [packages, setPackages] = useState<TicketPackage[]>([]);
  const [availableTickets, setAvailableTickets] = useState<AvailableTicket[]>(
    [],
  );

  // ----------------------------------------------------------
  // SELECTION
  // ----------------------------------------------------------

  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [selectedPackage, setSelectedPackage] = useState<TicketPackage | null>(
    null,
  );

  const [selectedTicketNumbers, setSelectedTicketNumbers] = useState<number[]>(
    [],
  );

  // ----------------------------------------------------------
  // CUSTOMER INFORMATION
  // ----------------------------------------------------------

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  // ----------------------------------------------------------
  // LOADING STATES
  // ----------------------------------------------------------

  const [isLoadingEvents, setIsLoadingEvents] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingPackages, setIsLoadingPackages] = useState(false);
  const [isLoadingTickets, setIsLoadingTickets] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ----------------------------------------------------------
  // STEP
  // ----------------------------------------------------------

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // ==========================================================
  // LOAD PUBLIC EVENTS
  // GET /events/
  // ==========================================================

  const loadEvents = useCallback(async (refresh = false) => {
    try {
      if (refresh) {
        setIsRefreshing(true);
      } else {
        setIsLoadingEvents(true);
      }

      const response = await api.get("/events/");

      const eventData = extractResults<EventItem>(response.data);

      setEvents(eventData.filter((event) => event.status === "PUBLISHED"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsLoadingEvents(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  // ==========================================================
  // SELECT EVENT
  // GET /events/{eventId}/packages/
  // ==========================================================

  const handleSelectEvent = async (event: EventItem) => {
    setSelectedEvent(event);
    setSelectedPackage(null);
    setSelectedTicketNumbers([]);
    setPackages([]);
    setAvailableTickets([]);
    setStep(2);

    try {
      setIsLoadingPackages(true);

      const response = await api.get(`/events/${event.id}/packages/`);

      const packageData = extractResults<TicketPackage>(response.data);

      setPackages(packageData.filter((item) => item.is_active));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsLoadingPackages(false);
    }
  };

  // ==========================================================
  // SELECT PACKAGE
  // GET /events/{eventId}/tickets/available/
  // ==========================================================

  const handleSelectPackage = async (ticketPackage: TicketPackage) => {
    if (!selectedEvent) return;

    setSelectedPackage(ticketPackage);
    setSelectedTicketNumbers([]);
    setAvailableTickets([]);

    try {
      setIsLoadingTickets(true);

      const response = await api.get(
        `/events/${selectedEvent.id}/tickets/available/`,
      );

      const ticketData = extractResults<AvailableTicket>(response.data);

      setAvailableTickets(
        ticketData.filter((ticket) => ticket.status === "AVAILABLE"),
      );

      setStep(3);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsLoadingTickets(false);
    }
  };

  // ==========================================================
  // SELECT / DESELECT TICKET NUMBERS
  // ==========================================================

  const handleToggleTicket = (ticketNumber: number) => {
    if (!selectedPackage) return;

    setSelectedTicketNumbers((previous) => {
      const alreadySelected = previous.includes(ticketNumber);

      if (alreadySelected) {
        return previous.filter((number) => number !== ticketNumber);
      }

      if (previous.length >= selectedPackage.quantity) {
        toast.error(`You can select only ${selectedPackage.quantity} tickets.`);

        return previous;
      }

      return [...previous, ticketNumber].sort((a, b) => a - b);
    });
  };

  // ==========================================================
  // TICKET SELECTION VALIDATION
  // ==========================================================

  const hasSelectedRequiredTickets = useMemo(() => {
    if (!selectedPackage) return false;

    return selectedTicketNumbers.length === selectedPackage.quantity;
  }, [selectedPackage, selectedTicketNumbers]);

  // ==========================================================
  // SUBMIT TICKET ORDER
  // POST /events/{eventId}/ticket-orders/
  // ==========================================================

  const handleCreateOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedEvent || !selectedPackage) {
      toast.error("Please select an event and ticket package.");
      return;
    }

    if (!hasSelectedRequiredTickets) {
      toast.error(
        `Please select exactly ${selectedPackage.quantity} available tickets.`,
      );
      return;
    }

    const normalizedPhone = phoneNumber.trim();

    const ethiopianPhoneRegex = /^(?:(?:09|07)[0-9]{8}|\+251[97][0-9]{8})$/;

    if (!ethiopianPhoneRegex.test(normalizedPhone)) {
      toast.error("Enter a valid Ethiopian phone number.");
      return;
    }

    const payload: TicketOrderPayload = {
      package: selectedPackage.id,
      ticketNumbers: selectedTicketNumbers,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      phoneNumber: normalizedPhone,
    };

    try {
      setIsSubmitting(true);

      const response = await api.post<OrderResponse>(
        `/events/${selectedEvent.id}/ticket-orders/`,
        payload,
      );

      const data = response.data;

      if (data.checkout_url) {
        toast.success(
          "Your ticket reservation was created. Redirecting to payment...",
        );

        window.location.assign(data.checkout_url);
        return;
      }

      if (data.success === false) {
        toast.error(data.message || "Unable to initialize payment.");
        return;
      }

      toast.error(
        "The order was created, but no checkout URL was returned. Contact support with your order reference.",
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  // ==========================================================
  // RESET / NAVIGATION
  // ==========================================================

  const handleBackToEvents = () => {
    setSelectedEvent(null);
    setSelectedPackage(null);
    setSelectedTicketNumbers([]);
    setPackages([]);
    setAvailableTickets([]);
    setStep(1);
  };

  const handleBackToPackages = () => {
    setSelectedPackage(null);
    setSelectedTicketNumbers([]);
    setAvailableTickets([]);
    setStep(2);
  };

  const handleBackToTickets = () => {
    setStep(3);
  };

  // ==========================================================
  // PAGE UI
  // ==========================================================

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-black dark:text-white">
      <main>
        {/* ================================================== */}
        {/* HERO */}
        {/* ================================================== */}

        <section className="relative h-[280px] overflow-hidden bg-zinc-900 sm:h-[320px] lg:h-[360px]">
          <Image
            src="/event3.jpg"
            alt="Community event"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />

          <div className="absolute inset-0 bg-gradient-to-r from-[#241024]/85 via-[#521842]/60 to-[#241024]/75" />

          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center text-white"
          >
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Make a Difference Today
            </h1>

            <p className="mt-4 max-w-2xl text-sm text-white/90 sm:text-base lg:text-lg">
              Join our community events and be part of something meaningful.
            </p>
          </motion.div>
        </section>

        {/* ================================================== */}
        {/* CONTENT */}
        {/* ================================================== */}

        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          {/* HEADER */}

          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-3xl font-black text-zinc-900 dark:text-white sm:text-4xl">
                Get Your Event Ticket
              </h2>

              <p className="mt-2 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
                Choose an event, select your package and available ticket
                numbers, and complete your reservation.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadEvents(true)}
              disabled={isRefreshing}
              className={secondaryButtonClass}
            >
              <RefreshCw
                size={16}
                className={isRefreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>

          {/* ================================================== */}
          {/* STEP INDICATOR */}
          {/* ================================================== */}

          <div className="mb-10 grid grid-cols-4 gap-2">
            {[
              { number: 1, label: "Event" },
              { number: 2, label: "Package" },
              { number: 3, label: "Tickets" },
              { number: 4, label: "Details" },
            ].map((item) => (
              <div key={item.number} className="flex flex-col gap-2">
                <div
                  className={`h-1.5 rounded-full transition ${
                    step >= item.number
                      ? "bg-[#A56BB8]"
                      : "bg-zinc-200 dark:bg-zinc-800"
                  }`}
                />

                <span
                  className={`text-xs font-semibold sm:text-sm ${
                    step >= item.number ? "text-[#A56BB8]" : "text-zinc-400"
                  }`}
                >
                  {item.number}. {item.label}
                </span>
              </div>
            ))}
          </div>

          {/* ================================================== */}
          {/* STEP 1: EVENT SELECTION */}
          {/* ================================================== */}

          {step === 1 && (
            <section>
              <div className="mb-6">
                <h3 className="text-xl font-bold">Choose an Event</h3>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Select the event you want to attend.
                </p>
              </div>

              {isLoadingEvents ? (
                <div className="flex min-h-52 items-center justify-center">
                  <Loader2 className="animate-spin text-[#A56BB8]" size={32} />
                </div>
              ) : events.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
                  <Ticket size={36} className="mx-auto text-zinc-400" />
                  <h3 className="mt-4 font-bold">No events available</h3>
                  <p className="mt-2 text-sm text-zinc-500">
                    Published events will appear here when available.
                  </p>
                </div>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {events.map((event) => (
                    <motion.article
                      key={event.id}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <div className="flex h-40 items-center justify-center bg-gradient-to-br from-[#A56BB8]/20 to-[#521842]/30">
                        <Ticket size={48} className="text-[#A56BB8]" />
                      </div>

                      <div className="p-5">
                        <h3 className="text-lg font-bold">{event.title}</h3>

                        <p className="mt-2 line-clamp-3 text-sm text-zinc-500 dark:text-zinc-400">
                          {event.description}
                        </p>

                        <div className="mt-4 space-y-2 text-sm text-zinc-500 dark:text-zinc-400">
                          <div className="flex items-center gap-2">
                            <MapPin size={15} />
                            <span>{event.location}</span>
                          </div>

                          <div className="flex items-center gap-2">
                            <CalendarDays size={15} />
                            <span>{formatDate(event.startDate)}</span>
                          </div>

                          <div className="flex items-center gap-2">
                            <Users size={15} />
                            <span>{event.capacity} capacity</span>
                          </div>
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                          <div>
                            <p className="text-xs text-zinc-500">
                              Starting price
                            </p>
                            <p className="font-bold text-[#A56BB8]">
                              {formatMoney(event.ticketPrice, event.currency)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleSelectEvent(event)}
                            className={primaryButtonClass}
                          >
                            Choose Event
                            <ChevronRight size={16} />
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ================================================== */}
          {/* STEP 2: PACKAGE SELECTION */}
          {/* ================================================== */}

          {step === 2 && selectedEvent && (
            <section>
              <button
                type="button"
                onClick={handleBackToEvents}
                className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-zinc-500 hover:text-[#A56BB8]"
              >
                <ArrowLeft size={16} />
                Back to Events
              </button>

              <div className="mb-6">
                <p className="text-sm font-semibold text-[#A56BB8]">
                  Selected Event
                </p>
                <h3 className="mt-1 text-2xl font-black">
                  {selectedEvent.title}
                </h3>
                <p className="mt-2 text-sm text-zinc-500">
                  Choose the ticket package you want.
                </p>
              </div>

              {isLoadingPackages ? (
                <div className="flex min-h-52 items-center justify-center">
                  <Loader2 className="animate-spin text-[#A56BB8]" size={32} />
                </div>
              ) : packages.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
                  <Ticket size={36} className="mx-auto text-zinc-400" />
                  <h3 className="mt-4 font-bold">
                    No ticket packages available
                  </h3>
                  <p className="mt-2 text-sm text-zinc-500">
                    Please check again later.
                  </p>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {packages.map((ticketPackage) => (
                    <article
                      key={ticketPackage.id}
                      className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <div className="flex items-center justify-between">
                        <span className="rounded-full bg-[#A56BB8]/10 px-3 py-1 text-xs font-bold text-[#A56BB8]">
                          {ticketPackage.quantity} ticket
                          {ticketPackage.quantity > 1 ? "s" : ""}
                        </span>

                        <Ticket size={22} className="text-[#A56BB8]" />
                      </div>

                      <h4 className="mt-5 text-xl font-bold">
                        {ticketPackage.name}
                      </h4>

                      <p className="mt-3 text-2xl font-black text-[#A56BB8]">
                        {formatMoney(
                          ticketPackage.totalPrice,
                          selectedEvent.currency,
                        )}
                      </p>

                      <p className="mt-2 text-sm text-zinc-500">
                        Total package price
                      </p>

                      <button
                        type="button"
                        onClick={() => void handleSelectPackage(ticketPackage)}
                        disabled={isLoadingTickets}
                        className={`${primaryButtonClass} mt-6 w-full`}
                      >
                        Choose Package
                        <ChevronRight size={16} />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ================================================== */}
          {/* STEP 3: AVAILABLE TICKET NUMBERS */}
          {/* ================================================== */}

          {step === 3 && selectedEvent && selectedPackage && (
            <section>
              <button
                type="button"
                onClick={handleBackToPackages}
                className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-zinc-500 hover:text-[#A56BB8]"
              >
                <ArrowLeft size={16} />
                Back to Packages
              </button>

              <div className="mb-6">
                <p className="text-sm font-semibold text-[#A56BB8]">
                  {selectedEvent.title}
                </p>

                <h3 className="mt-1 text-2xl font-black">
                  Choose Available Ticket Numbers
                </h3>

                <p className="mt-2 text-sm text-zinc-500">
                  Package: {selectedPackage.name} · Select exactly{" "}
                  {selectedPackage.quantity} ticket
                  {selectedPackage.quantity > 1 ? "s" : ""}.
                </p>
              </div>

              <div className="mb-6 rounded-2xl border border-[#A56BB8]/30 bg-[#A56BB8]/5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-zinc-500">
                      Selected ticket numbers
                    </p>
                    <p className="mt-1 text-2xl font-black text-[#A56BB8]">
                      {selectedTicketNumbers.length} /{" "}
                      {selectedPackage.quantity}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-sm text-zinc-500">Package total</p>
                    <p className="mt-1 text-lg font-bold">
                      {formatMoney(
                        selectedPackage.totalPrice,
                        selectedEvent.currency,
                      )}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {selectedTicketNumbers.map((number) => (
                    <span
                      key={number}
                      className="rounded-lg bg-[#A56BB8] px-3 py-1.5 text-sm font-bold text-white"
                    >
                      #{number}
                    </span>
                  ))}
                </div>
              </div>

              {isLoadingTickets ? (
                <div className="flex min-h-52 items-center justify-center">
                  <Loader2 className="animate-spin text-[#A56BB8]" size={32} />
                </div>
              ) : availableTickets.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
                  <Ticket size={36} className="mx-auto text-zinc-400" />
                  <h3 className="mt-4 font-bold">No available tickets</h3>
                  <p className="mt-2 text-sm text-zinc-500">
                    There are currently no available ticket numbers for this
                    event.
                  </p>
                </div>
              ) : (
                <>
                  <div className="mb-5 flex flex-wrap gap-4 text-xs font-medium text-zinc-500">
                    <span className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded bg-zinc-200 dark:bg-zinc-700" />
                      Available
                    </span>

                    <span className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded bg-[#A56BB8]" />
                      Selected
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
                    {availableTickets.map((ticket) => {
                      const isSelected = selectedTicketNumbers.includes(
                        ticket.ticketNumber,
                      );

                      return (
                        <button
                          key={ticket.ticketNumber}
                          type="button"
                          onClick={() =>
                            handleToggleTicket(ticket.ticketNumber)
                          }
                          aria-pressed={isSelected}
                          className={`relative flex aspect-square items-center justify-center rounded-xl border text-sm font-bold transition ${
                            isSelected
                              ? "border-[#A56BB8] bg-[#A56BB8] text-white shadow-md"
                              : "border-zinc-200 bg-white text-zinc-700 hover:border-[#A56BB8] hover:text-[#A56BB8] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                          }`}
                        >
                          {isSelected && (
                            <Check
                              size={13}
                              className="absolute right-1 top-1"
                            />
                          )}
                          {ticket.ticketNumber}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-8 flex flex-col justify-between gap-4 border-t border-zinc-200 pt-6 sm:flex-row sm:items-center dark:border-zinc-800">
                    <p className="text-sm text-zinc-500">
                      {availableTickets.length} available ticket numbers
                    </p>

                    <button
                      type="button"
                      disabled={!hasSelectedRequiredTickets}
                      onClick={() => setStep(4)}
                      className={primaryButtonClass}
                    >
                      Continue
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </>
              )}
            </section>
          )}

          {/* ================================================== */}
          {/* STEP 4: CUSTOMER DETAILS AND ORDER */}
          {/* ================================================== */}

          {step === 4 && selectedEvent && selectedPackage && (
            <section>
              <button
                type="button"
                onClick={handleBackToTickets}
                className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-zinc-500 hover:text-[#A56BB8]"
              >
                <ArrowLeft size={16} />
                Back to Tickets
              </button>

              <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
                {/* CUSTOMER FORM */}

                <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8 dark:border-zinc-800 dark:bg-zinc-950">
                  <h3 className="text-2xl font-black">Your Information</h3>

                  <p className="mt-2 text-sm text-zinc-500">
                    Enter your contact details to create your ticket order.
                  </p>

                  <form onSubmit={handleCreateOrder} className="mt-7 space-y-5">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="firstName"
                          className="mb-2 block text-sm font-semibold"
                        >
                          First Name
                        </label>

                        <input
                          id="firstName"
                          type="text"
                          autoComplete="given-name"
                          required
                          maxLength={100}
                          value={firstName}
                          onChange={(event) => setFirstName(event.target.value)}
                          placeholder="Enter first name"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="lastName"
                          className="mb-2 block text-sm font-semibold"
                        >
                          Last Name
                        </label>

                        <input
                          id="lastName"
                          type="text"
                          autoComplete="family-name"
                          required
                          maxLength={100}
                          value={lastName}
                          onChange={(event) => setLastName(event.target.value)}
                          placeholder="Enter last name"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="email"
                        className="mb-2 block text-sm font-semibold"
                      >
                        Email Address
                      </label>

                      <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="example@email.com"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="phoneNumber"
                        className="mb-2 block text-sm font-semibold"
                      >
                        Phone Number
                      </label>

                      <input
                        id="phoneNumber"
                        type="tel"
                        autoComplete="tel"
                        required
                        value={phoneNumber}
                        onChange={(event) => setPhoneNumber(event.target.value)}
                        placeholder="09XXXXXXXX or +2519XXXXXXXX"
                        className={inputClass}
                      />

                      <p className="mt-2 text-xs text-zinc-500">
                        Enter a valid Ethiopian mobile number.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className={`${primaryButtonClass} w-full`}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 size={17} className="animate-spin" />
                          Creating Order...
                        </>
                      ) : (
                        <>
                          Order Ticket
                          <ChevronRight size={17} />
                        </>
                      )}
                    </button>
                  </form>
                </div>

                {/* ORDER SUMMARY */}

                <aside className="h-fit rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
                  <h3 className="text-lg font-bold">Order Summary</h3>

                  <div className="mt-5 space-y-4">
                    <div>
                      <p className="text-xs text-zinc-500">Event</p>
                      <p className="mt-1 font-semibold">
                        {selectedEvent.title}
                      </p>
                    </div>

                    <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                      <p className="text-xs text-zinc-500">Location</p>
                      <p className="mt-1 font-semibold">
                        {selectedEvent.location}
                      </p>
                    </div>

                    <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                      <p className="text-xs text-zinc-500">Package</p>
                      <p className="mt-1 font-semibold">
                        {selectedPackage.name}
                      </p>
                    </div>

                    <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                      <p className="text-xs text-zinc-500">
                        Selected ticket numbers
                      </p>

                      <div className="mt-2 flex flex-wrap gap-2">
                        {selectedTicketNumbers.map((number) => (
                          <span
                            key={number}
                            className="rounded-lg bg-[#A56BB8]/10 px-3 py-1.5 text-sm font-bold text-[#A56BB8]"
                          >
                            #{number}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-zinc-500">Quantity</span>
                        <span className="font-bold">
                          {selectedPackage.quantity}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-sm text-zinc-500">Total</span>
                        <span className="text-xl font-black text-[#A56BB8]">
                          {formatMoney(
                            selectedPackage.totalPrice,
                            selectedEvent.currency,
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="mt-5 text-xs leading-5 text-zinc-500">
                    Your order will be reserved through the server. Follow the
                    Chapa checkout page to complete payment.
                  </p>
                </aside>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
