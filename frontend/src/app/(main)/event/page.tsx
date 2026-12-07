// "use client";

// import Image from "next/image";
// import { motion } from "framer-motion";

// export default function Event() {
//   // -------------------------------------------
//   //  Input fields
//   // -------------------------------------------

//   const inputClass =
//     "w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#A56BB8] focus:ring-2 focus:ring-[#A56BB8]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:placeholder:text-zinc-500";
//   //

//   // 7. Primary button
//   // -------------------------------------------

//   const buttonClass =
//     "cursor-pointer mt-8 group flex items-center justify-center gap-2 rounded-xl bg-[#A56BB8] py-4 text-sm font-bold text-white shadow-[0_4px_20px_rgba(165,107,184,0.16)] transition-all duration-200 whitespace-nowrap ease-out hover:bg-[#89539F] hover:shadow-[0_6px_24px_rgba(165,107,184,0.28)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A2D8] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#0B0B0C] disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none";
//   //

//   return (
//     <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-black dark:text-white">
//       <main>
//         <section className="relative h-[280px] overflow-hidden bg-zinc-900 sm:h-[320px] lg:h-[360px]">
//           <Image
//             src="/event3.jpg"
//             alt="Community members supporting a shared mission"
//             fill
//             priority
//             sizes="100vw"
//             className="object-cover object-center"
//           />

//           <div className="absolute inset-0 bg-gradient-to-r from-[#241024]/80 via-[#521842]/55 to-[#241024]/70" />

//           <motion.div
//             initial={{ opacity: 0, y: 25 }}
//             animate={{ opacity: 1, y: 0 }}
//             transition={{ duration: 0.7 }}
//             className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center text-white"
//           >
//             <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
//               Make a Difference Today
//             </h1>

//             <p className="mt-4 max-w-2xl text-sm text-white/90 sm:text-base lg:text-lg">
//               Together, we can support our community and create a better future.
//             </p>
//           </motion.div>
//         </section>
//         <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
//           <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
//             <div>
//               <h1 className="font-black text-3xl sm:text-4xl text-zinc-900 dark:text-white">
//                 Make Your Ticket
//               </h1>

//               <p className="mt-2 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
//                 Every ticket is for winning by opporunity !!!
//               </p>
//             </div>
//             <div className="flex gap-2">
//               <button
//                 type="normal"
//                 className={buttonClass}
//               >
//                 first Event
//               </button>
//               <button
//                 type="button"
//                 onClick={() => void loadEvents()}
//                 disabled={isRefreshing}
//                 className={secondaryButtonClass}
//               >
//                 <RefreshCw
//                   size={16}
//                   className={isRefreshing ? "animate-spin" : ""}
//                 />
//                 Refresh
//               </button>
//             </div>
//           </div>
//         </div>
//       </main>
//     </div>
//   );
// }

"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import {
  CalendarDays,
  MapPin,
  Ticket,
  Users,
  RefreshCw,
  ArrowRight,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Clock,
} from "lucide-react";

import { useCallback, useEffect, useMemo, useState } from "react";

import type { FormEvent } from "react";
import axios from "axios";
import { toast } from "sonner";

import api from "@/lib/axios";

// ============================================================
// TYPES
// ============================================================

interface PublicEvent {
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
  status: string;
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

interface TicketOrderResponse {
  success: boolean;
  message: string;

  order?: {
    reference: string;
    status: string;
    amount: string;
    currency: string;
    quantity: number;
    expires_at: string | null;
    paid_at: string | null;
  };

  checkout_url?: string;
  reference?: string;
  status?: string;
  expires_at?: string;
}

// ============================================================
// HELPERS
// ============================================================

function getResults<T>(data: T[] | { results?: T[] }): T[] {
  if (Array.isArray(data)) {
    return data;
  }

  return data.results ?? [];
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

    if (data && typeof data === "object") {
      const firstValue = Object.values(data)[0];

      if (typeof firstValue === "string") {
        return firstValue;
      }

      if (Array.isArray(firstValue)) {
        return String(firstValue[0]);
      }
    }

    return error.message || "Something went wrong.";
  }

  return "An unexpected error occurred.";
}

function formatDate(value: string): string {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleString("en-ET", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatMoney(amount: string | number, currency: string): string {
  const value = Number(amount);

  if (!Number.isFinite(value)) {
    return `${amount} ${currency}`;
  }

  return new Intl.NumberFormat("en-ET", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

function isSalesOpen(event: PublicEvent): boolean {
  const now = Date.now();

  const salesStart = new Date(event.salesStart).getTime();
  const salesEnd = new Date(event.salesEnd).getTime();

  return (
    Number.isFinite(salesStart) &&
    Number.isFinite(salesEnd) &&
    now >= salesStart &&
    now <= salesEnd
  );
}

// ============================================================
// COMPONENT
// ============================================================

export default function EventPage() {
  // ----------------------------------------------------------
  // STATES
  // ----------------------------------------------------------

  const [events, setEvents] = useState<PublicEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState("");

  const [packages, setPackages] = useState<TicketPackage[]>([]);
  const [selectedPackageId, setSelectedPackageId] = useState("");

  const [availableTickets, setAvailableTickets] = useState<AvailableTicket[]>(
    [],
  );

  const [selectedTicketNumbers, setSelectedTicketNumbers] = useState<number[]>(
    [],
  );

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  const [isLoadingEvents, setIsLoadingEvents] = useState(true);
  const [isLoadingPackages, setIsLoadingPackages] = useState(false);
  const [isLoadingTickets, setIsLoadingTickets] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [error, setError] = useState("");

  // ----------------------------------------------------------
  // SELECTED DATA
  // ----------------------------------------------------------

  const selectedEvent = useMemo(
    () => events.find((event) => event.id === selectedEventId),
    [events, selectedEventId],
  );

  const selectedPackage = useMemo(
    () => packages.find((item) => item.id === selectedPackageId),
    [packages, selectedPackageId],
  );

  const salesOpen = selectedEvent ? isSalesOpen(selectedEvent) : false;

  const requiredQuantity = selectedPackage?.quantity ?? 0;

  const ticketsSelected = selectedTicketNumbers.length;

  const canSubmit =
    Boolean(selectedEvent) &&
    Boolean(selectedPackage) &&
    salesOpen &&
    ticketsSelected === requiredQuantity &&
    firstName.trim().length > 0 &&
    lastName.trim().length > 0 &&
    email.trim().length > 0 &&
    phoneNumber.trim().length > 0 &&
    !isSubmitting;

  // ----------------------------------------------------------
  // CSS CLASSES
  // ----------------------------------------------------------

  const inputClass =
    "w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#A56BB8] focus:ring-2 focus:ring-[#A56BB8]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white";

  const buttonClass =
    "flex w-full items-center justify-center gap-2 rounded-xl bg-[#A56BB8] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#89539F] disabled:cursor-not-allowed disabled:opacity-50";

  const secondaryButtonClass =
    "flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800";

  // ----------------------------------------------------------
  // 1. LOAD PUBLIC EVENTS
  // ----------------------------------------------------------

  const loadEvents = useCallback(async () => {
    try {
      setError("");
      setIsLoadingEvents(true);

      const response = await api.get<
        PublicEvent[] | { results?: PublicEvent[] }
      >("/events/");

      const eventData = getResults(response.data);

      setEvents(eventData);

      // Automatically select the first published event.
      setSelectedEventId((current) => {
        if (eventData.some((event) => event.id === current)) {
          return current;
        }

        return eventData[0]?.id ?? "";
      });
    } catch (error) {
      const message = getErrorMessage(error);

      setError(message);
      toast.error(message);
    } finally {
      setIsLoadingEvents(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  // ----------------------------------------------------------
  // 2. LOAD PACKAGES WHEN EVENT CHANGES
  // ----------------------------------------------------------

  useEffect(() => {
    if (!selectedEventId) {
      setPackages([]);
      return;
    }

    let cancelled = false;

    async function loadPackages() {
      try {
        setIsLoadingPackages(true);
        setPackages([]);

        const response = await api.get<
          TicketPackage[] | { results?: TicketPackage[] }
        >(`/events/${selectedEventId}/packages/`);

        if (cancelled) return;

        const packageData = getResults(response.data).filter(
          (item) => item.is_active,
        );

        setPackages(packageData);
      } catch (error) {
        if (!cancelled) {
          toast.error(getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setIsLoadingPackages(false);
        }
      }
    }

    void loadPackages();

    return () => {
      cancelled = true;
    };
  }, [selectedEventId]);

  // ----------------------------------------------------------
  // 3. LOAD AVAILABLE TICKETS WHEN PACKAGE CHANGES
  // ----------------------------------------------------------

  useEffect(() => {
    if (!selectedEventId || !selectedPackageId) {
      setAvailableTickets([]);
      return;
    }

    let cancelled = false;

    async function loadTickets() {
      try {
        setIsLoadingTickets(true);
        setAvailableTickets([]);

        // const response = await api.get<
        //   AvailableTicket[] | { results?: AvailableTicket[] }
        // >(`/events/${selectedEventId}/tickets/available/`);

        // if (cancelled) return;

        // const ticketData = getResults(response.data).filter(
        //   (ticket) => ticket.status === "AVAILABLE",
        // );

        // setAvailableTickets(ticketData);

        const response = await api.get<
          AvailableTicket[] | { results?: AvailableTicket[] }
        >(`/events/${selectedEventId}/tickets/available/`);

        console.log("Selected Event ID:", selectedEventId);
        console.log("Selected Package ID:", selectedPackageId);
        console.log("Raw Available Tickets Response:", response.data);

        const ticketData = getResults(response.data);

        console.log("Parsed Ticket Data:", ticketData);

        const availableData = ticketData.filter(
          (ticket) => ticket.status === "AVAILABLE",
        );

        console.log("Available Ticket Data:", availableData);

        setAvailableTickets(availableData);
      } catch (error) {
        if (!cancelled) {
          toast.error(getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setIsLoadingTickets(false);
        }
      }
    }

    void loadTickets();

    return () => {
      cancelled = true;
    };
  }, [selectedEventId, selectedPackageId]);

  // ----------------------------------------------------------
  // 4. SELECT EVENT
  // ----------------------------------------------------------

  function handleSelectEvent(eventId: string) {
    setSelectedEventId(eventId);

    setSelectedPackageId("");
    setSelectedTicketNumbers([]);
    setAvailableTickets([]);

    setFirstName("");
    setLastName("");
    setEmail("");
    setPhoneNumber("");
  }

  // ----------------------------------------------------------
  // 5. SELECT PACKAGE
  // ----------------------------------------------------------

  function handleSelectPackage(packageId: string) {
    setSelectedPackageId(packageId);
    setSelectedTicketNumbers([]);
    setAvailableTickets([]);
  }

  // ----------------------------------------------------------
  // 6. SELECT TICKET NUMBERS
  // ----------------------------------------------------------

  function handleSelectTicket(ticketNumber: number) {
    if (!selectedPackage) return;

    setSelectedTicketNumbers((current) => {
      const alreadySelected = current.includes(ticketNumber);

      if (alreadySelected) {
        return current.filter((number) => number !== ticketNumber);
      }

      if (current.length >= selectedPackage.quantity) {
        toast.error(`You can select only ${selectedPackage.quantity} tickets.`);

        return current;
      }

      return [...current, ticketNumber].sort((a, b) => a - b);
    });
  }

  // ----------------------------------------------------------
  // 7. REFRESH EVENTS
  // ----------------------------------------------------------

  function handleRefresh() {
    setIsRefreshing(true);
    void loadEvents();
  }

  // ----------------------------------------------------------
  // 8. SUBMIT TICKET ORDER
  // ----------------------------------------------------------

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedEvent || !selectedPackage) {
      toast.error("Please select an event and ticket package.");
      return;
    }

    if (!salesOpen) {
      toast.error("Ticket sales are currently closed.");
      return;
    }

    if (selectedTicketNumbers.length !== selectedPackage.quantity) {
      toast.error(`Please select exactly ${selectedPackage.quantity} tickets.`);
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const phonePattern = /^(?:(?:09|07)[0-9]{8}|\+251[97][0-9]{8})$/;

    if (!emailPattern.test(email.trim())) {
      toast.error("Please enter a valid email address.");
      return;
    }

    if (!phonePattern.test(phoneNumber.trim())) {
      toast.error("Enter a valid Ethiopian phone number.");
      return;
    }

    try {
      setIsSubmitting(true);

      const response = await api.post<TicketOrderResponse>(
        `/events/${selectedEvent.id}/ticket-orders/`,
        {
          package: selectedPackage.id,
          ticketNumbers: selectedTicketNumbers,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phoneNumber: phoneNumber.trim(),
        },
      );

      // const data = response.data;

      // if (data.checkout_url) {
      //   toast.success(
      //     "Your reservation was created. Redirecting to payment...",
      //   );

      //   window.location.assign(data.checkout_url);
      //   return;
      // }

      // toast.error(data.message || "Payment checkout could not be created.");

      const data = response.data;

      console.log("Ticket Order API Response:", data);
      console.log("Checkout URL:", data.checkout_url);
      console.log("Order:", data.order);

      if (data.checkout_url) {
        toast.success(
          "Your reservation was created. Redirecting to payment...",
        );

        window.location.assign(data.checkout_url);
        return;
      }

      console.error("Chapa checkout URL is missing:", data);

      toast.error(data.message || "Payment checkout could not be created.");
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.error("Ticket Order Error:", {
          status: error.response?.status,
          response: error.response?.data,
          url: error.config?.url,
          method: error.config?.method,
        });

        const message = getErrorMessage(error);
        toast.error(message);

        const reference = error.response?.data?.reference;

        if (reference) {
          toast.info(`Reservation reference: ${reference}`, {
            duration: 10000,
          });
        }
      } else {
        console.error("Unexpected Ticket Order Error:", error);
        toast.error("An unexpected error occurred.");
      }
    } finally {
      setIsSubmitting(false);
    }
    // } catch (error) {
    //   const message = getErrorMessage(error);

    //   toast.error(message);

    //   // A 502 response can mean that payment initialization
    //   // could not be confirmed. Keep the reference for support.
    //   if (axios.isAxiosError(error)) {
    //     const reference = error.response?.data?.reference;

    //     if (reference) {
    //       toast.info(`Reservation reference: ${reference}`, {
    //         duration: 10000,
    //       });
    //     }
    //   }
    // } finally {
    //   setIsSubmitting(false);
    // }
  }

  // ============================================================
  // UI
  // ============================================================

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-black dark:text-white">
      <main>
        {/* ================================================== */}
        {/* HERO */}
        {/* ================================================== */}

        <section className="relative h-[280px] overflow-hidden bg-zinc-900 sm:h-[320px] lg:h-[360px]">
          <Image
            src="/event3.jpg"
            alt="Community members supporting a shared mission"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />

          <div className="absolute inset-0 bg-gradient-to-r from-[#241024]/80 via-[#521842]/55 to-[#241024]/70" />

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
              Come together, participate in our community events, and help
              create a better future.
            </p>
          </motion.div>
        </section>

        {/* ================================================== */}
        {/* MAIN CONTENT */}
        {/* ================================================== */}

        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          {/* HEADER */}

          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-3xl font-black sm:text-4xl">
                Book Your Ticket
              </h2>

              <p className="mt-2 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
                Choose an event, select your ticket package, and complete your
                booking securely.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className={secondaryButtonClass}
            >
              <RefreshCw
                size={16}
                className={isRefreshing ? "animate-spin" : ""}
              />
              Refresh Events
            </button>
          </div>

          {/* ERROR */}

          {error && (
            <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              <AlertCircle size={20} />
              {error}
            </div>
          )}

          {/* ================================================== */}
          {/* STEP 1: EVENTS */}
          {/* ================================================== */}

          <section className="mb-14">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A56BB8] text-sm font-bold text-white">
                1
              </div>

              <h3 className="text-xl font-bold">Choose an Event</h3>
            </div>

            {isLoadingEvents ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="animate-spin text-[#A56BB8]" size={32} />
              </div>
            ) : events.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 p-12 text-center dark:border-zinc-700">
                <CalendarDays
                  className="mx-auto mb-4 text-zinc-400"
                  size={36}
                />

                <h4 className="font-bold">No published events available</h4>

                <p className="mt-2 text-sm text-zinc-500">
                  Please check again later.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {events.map((event) => {
                  const isSelected = selectedEventId === event.id;

                  return (
                    <motion.button
                      key={event.id}
                      type="button"
                      whileHover={{ y: -4 }}
                      onClick={() => handleSelectEvent(event.id)}
                      aria-pressed={isSelected}
                      className={`rounded-2xl border p-6 text-left transition ${
                        isSelected
                          ? "border-[#A56BB8] bg-[#A56BB8]/5 ring-2 ring-[#A56BB8]/20"
                          : "border-zinc-200 bg-white hover:border-[#A56BB8]/50 dark:border-zinc-800 dark:bg-zinc-950"
                      }`}
                    >
                      <div className="mb-4 flex items-start justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#A56BB8]/10 text-[#A56BB8]">
                          <CalendarDays size={22} />
                        </div>

                        {isSelected && (
                          <CheckCircle2 size={22} className="text-[#A56BB8]" />
                        )}
                      </div>

                      <h4 className="text-lg font-bold">{event.title}</h4>

                      <p className="mt-2 line-clamp-3 text-sm text-zinc-500 dark:text-zinc-400">
                        {event.description || "Join our community event."}
                      </p>

                      <div className="mt-5 space-y-3 text-sm">
                        <div className="flex items-center gap-2 text-zinc-500">
                          <MapPin size={16} />
                          {event.location || "Location to be announced"}
                        </div>

                        <div className="flex items-center gap-2 text-zinc-500">
                          <CalendarDays size={16} />
                          {formatDate(event.startDate)}
                        </div>

                        <div className="flex items-center gap-2 text-zinc-500">
                          <Users size={16} />
                          Capacity: {event.capacity}
                        </div>
                      </div>

                      <div className="mt-5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                        <p className="text-xs text-zinc-500">
                          Starting ticket price
                        </p>

                        <p className="mt-1 text-xl font-extrabold text-[#A56BB8]">
                          {formatMoney(event.ticketPrice, event.currency)}
                        </p>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </section>

          {/* ================================================== */}
          {/* STEP 2: PACKAGES */}
          {/* ================================================== */}

          {selectedEvent && (
            <section className="mb-14">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A56BB8] text-sm font-bold text-white">
                  2
                </div>

                <div>
                  <h3 className="text-xl font-bold">Choose a Ticket Package</h3>

                  <p className="text-sm text-zinc-500">{selectedEvent.title}</p>
                </div>
              </div>

              {!salesOpen && (
                <div className="mb-5 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
                  <Clock size={20} />
                  Ticket sales are currently closed for this event.
                </div>
              )}

              {isLoadingPackages ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="animate-spin text-[#A56BB8]" size={30} />
                </div>
              ) : packages.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
                  <Ticket className="mx-auto mb-3 text-zinc-400" size={32} />

                  <p className="font-semibold">No active ticket packages</p>

                  <p className="mt-2 text-sm text-zinc-500">
                    Packages for this event are not available yet.
                  </p>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {packages.map((item) => {
                    const isSelected = selectedPackageId === item.id;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectPackage(item.id)}
                        aria-pressed={isSelected}
                        disabled={!salesOpen}
                        className={`rounded-2xl border p-6 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                          isSelected
                            ? "border-[#A56BB8] bg-[#A56BB8]/5 ring-2 ring-[#A56BB8]/20"
                            : "border-zinc-200 bg-white hover:border-[#A56BB8]/50 dark:border-zinc-800 dark:bg-zinc-950"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#A56BB8]/10 text-[#A56BB8]">
                            <Ticket size={22} />
                          </div>

                          {isSelected && (
                            <CheckCircle2
                              size={21}
                              className="text-[#A56BB8]"
                            />
                          )}
                        </div>

                        <h4 className="mt-5 text-lg font-bold">{item.name}</h4>

                        <p className="mt-2 text-sm text-zinc-500">
                          {item.quantity} ticket
                          {item.quantity > 1 ? "s" : ""}
                        </p>

                        <p className="mt-5 text-2xl font-extrabold text-[#A56BB8]">
                          {formatMoney(item.totalPrice, selectedEvent.currency)}
                        </p>

                        <p className="mt-1 text-xs text-zinc-500">
                          Total package price
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* ================================================== */}
          {/* STEP 3: TICKET NUMBERS */}
          {/* ================================================== */}

          {selectedPackage && (
            <section className="mb-14">
              <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A56BB8] text-sm font-bold text-white">
                    3
                  </div>

                  <div>
                    <h3 className="text-xl font-bold">Select Ticket Numbers</h3>

                    <p className="text-sm text-zinc-500">
                      Choose exactly {selectedPackage.quantity} tickets.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#A56BB8]/10 px-4 py-3 text-sm font-bold text-[#A56BB8]">
                  {ticketsSelected} / {requiredQuantity} selected
                </div>
              </div>

              {isLoadingTickets ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="animate-spin text-[#A56BB8]" size={30} />
                </div>
              ) : availableTickets.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
                  <AlertCircle
                    className="mx-auto mb-3 text-zinc-400"
                    size={32}
                  />

                  <p className="font-semibold">No available tickets</p>

                  <p className="mt-2 text-sm text-zinc-500">
                    Please check again later.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950 sm:p-7">
                  <div className="mb-5 flex flex-wrap gap-4 text-xs text-zinc-500">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded bg-zinc-100 dark:bg-zinc-800" />
                      Available
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded bg-[#A56BB8]" />
                      Selected
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
                    {availableTickets.map((ticket) => {
                      const isSelected = selectedTicketNumbers.includes(
                        ticket.ticketNumber,
                      );

                      const selectionFull =
                        ticketsSelected >= requiredQuantity && !isSelected;

                      return (
                        <button
                          key={ticket.ticketNumber}
                          type="button"
                          onClick={() =>
                            handleSelectTicket(ticket.ticketNumber)
                          }
                          disabled={selectionFull}
                          aria-pressed={isSelected}
                          className={`rounded-lg border px-2 py-3 text-sm font-bold transition ${
                            isSelected
                              ? "border-[#A56BB8] bg-[#A56BB8] text-white"
                              : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-[#A56BB8] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                          } disabled:cursor-not-allowed disabled:opacity-40`}
                        >
                          {ticket.ticketNumber}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-6 border-t border-zinc-200 pt-5 dark:border-zinc-800">
                    <p className="text-sm text-zinc-500">
                      Selected ticket numbers
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {selectedTicketNumbers.length > 0 ? (
                        selectedTicketNumbers.map((number) => (
                          <span
                            key={number}
                            className="rounded-lg bg-[#A56BB8]/10 px-3 py-2 text-sm font-bold text-[#A56BB8]"
                          >
                            #{number}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-zinc-400">
                          No tickets selected yet.
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ================================================== */}
          {/* STEP 4: CUSTOMER INFORMATION */}
          {/* ================================================== */}

          {selectedPackage && (
            <section className="mb-14">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A56BB8] text-sm font-bold text-white">
                  4
                </div>

                <div>
                  <h3 className="text-xl font-bold">Your Information</h3>

                  <p className="text-sm text-zinc-500">
                    Enter your details to complete your booking.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="grid gap-8 lg:grid-cols-3">
                  {/* CUSTOMER FORM */}

                  <div className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950 lg:col-span-2">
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
                          required
                          maxLength={100}
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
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
                          required
                          maxLength={100}
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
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
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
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
                        required
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="09XXXXXXXX or +2519XXXXXXXX"
                        className={inputClass}
                      />

                      <p className="mt-2 text-xs text-zinc-500">
                        Use an Ethiopian phone number.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={!canSubmit}
                      className={buttonClass}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 size={18} className="animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          Continue to Payment
                          <ArrowRight size={18} />
                        </>
                      )}
                    </button>

                    <p className="text-center text-xs text-zinc-500">
                      Your order will be created before you continue to the
                      secure payment checkout.
                    </p>
                  </div>

                  {/* ORDER SUMMARY */}

                  <aside className="h-fit rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
                    <h3 className="text-lg font-bold">Booking Summary</h3>

                    <div className="mt-6 space-y-5">
                      <div>
                        <p className="text-xs text-zinc-500">Event</p>

                        <p className="mt-1 font-semibold">
                          {selectedEvent?.title}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-zinc-500">Ticket Package</p>

                        <p className="mt-1 font-semibold">
                          {selectedPackage.name}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-zinc-500">Quantity</p>

                        <p className="mt-1 font-semibold">
                          {selectedPackage.quantity} tickets
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-zinc-500">Ticket Numbers</p>

                        <p className="mt-1 break-words font-semibold">
                          {selectedTicketNumbers.length > 0
                            ? selectedTicketNumbers
                                .map((number) => `#${number}`)
                                .join(", ")
                            : "Not selected"}
                        </p>
                      </div>

                      <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
                        <p className="text-sm text-zinc-500">Total Amount</p>

                        <p className="mt-2 text-2xl font-extrabold text-[#A56BB8]">
                          {formatMoney(
                            selectedPackage.totalPrice,
                            selectedEvent?.currency ?? "ETB",
                          )}
                        </p>
                      </div>
                    </div>
                  </aside>
                </div>
              </form>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
