"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  X,
  Plus,
  CalendarDays,
  MapPin,
  Users,
  RefreshCw,
  Eye,
  Ticket,
  Save,
  Package,
} from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import axios from "axios";

import api, { initializeCsrf } from "@/lib/axios";

// ======================================================
// CONSTANTS AND TYPES
// ======================================================

const EVENT_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "CANCELLED",
  "COMPLETED",
] as const;

type EventStatus = (typeof EVENT_STATUSES)[number];

interface Event {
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
  created_at: string;
  updated_at: string;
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

interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

interface InventoryResponse {
  success: boolean;
  message?: string;
  event_id?: string;
  capacity?: number;
  generated_tickets?: number;
}

// ======================================================
// FORM TYPES
// ======================================================

interface EventFormValues {
  title: string;
  description: string;
  location: string;
  ticketPrice: string;
  capacity: string;
  startDate: string;
  endDate: string;
  salesStart: string;
  salesEnd: string;
  status: EventStatus;
}

interface PackageFormValues {
  event: string;
  name: string;
  quantity: string;
  is_active: boolean;
}

type EventFormField = keyof EventFormValues;
type PackageFormField = keyof PackageFormValues;

type EventErrors = Partial<Record<EventFormField, string>>;
type PackageErrors = Partial<Record<PackageFormField, string>>;

// ======================================================
// VALIDATION
// ======================================================

const eventSchema = z
  .object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().max(10000),
    location: z.string().trim().max(255),

    ticketPrice: z.coerce
      .number()
      .finite()
      .positive()
      .max(9999999999.99)
      .refine(
        (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8,
        "Ticket price can have at most 2 decimal places.",
      ),

    capacity: z.coerce.number().int().positive().max(2147483647),

    startDate: z.string().min(1, "Event start is required."),
    endDate: z.string().min(1, "Event end is required."),
    salesStart: z.string().min(1, "Sales start is required."),
    salesEnd: z.string().min(1, "Sales end is required."),

    status: z.enum(EVENT_STATUSES),
  })
  .superRefine((data, ctx) => {
    const start = Date.parse(data.startDate);
    const end = Date.parse(data.endDate);
    const salesStart = Date.parse(data.salesStart);
    const salesEnd = Date.parse(data.salesEnd);

    if (![start, end, salesStart, salesEnd].every(Number.isFinite)) {
      ctx.addIssue({
        code: "custom",
        path: ["startDate"],
        message: "Please enter valid dates.",
      });
      return;
    }

    if (end <= start) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Event end must be after event start.",
      });
    }

    if (salesEnd <= salesStart) {
      ctx.addIssue({
        code: "custom",
        path: ["salesEnd"],
        message: "Sales end must be after sales start.",
      });
    }

    if (salesStart >= start) {
      ctx.addIssue({
        code: "custom",
        path: ["salesStart"],
        message: "Sales must start before the event.",
      });
    }

    if (salesEnd > start) {
      ctx.addIssue({
        code: "custom",
        path: ["salesEnd"],
        message: "Sales must end before or at event start.",
      });
    }
  });

const packageSchema = z.object({
  event: z.string().uuid("Please select a valid event."),
  name: z.string().trim().min(3).max(200),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number.")
    .positive("Quantity must be greater than zero.")
    .max(10, "A package cannot contain more than 10 tickets."),
  is_active: z.boolean(),
});

// ======================================================
// INITIAL VALUES
// ======================================================

const initialEventForm: EventFormValues = {
  title: "",
  description: "",
  location: "",
  ticketPrice: "",
  capacity: "",
  startDate: "",
  endDate: "",
  salesStart: "",
  salesEnd: "",
  status: "DRAFT",
};

const initialPackageForm: PackageFormValues = {
  event: "",
  name: "",
  quantity: "",
  is_active: true,
};

// ======================================================
// STYLES
// ======================================================

const inputClass =
  "w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition focus:border-[#A56BB8] focus:ring-2 focus:ring-[#A56BB8]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white";

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#A56BB8] bg-[#A56BB8] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#89539F] disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200";

const labelClass =
  "mb-2 block text-sm font-semibold text-zinc-800 dark:text-zinc-200";

const errorClass = "mt-1 text-xs text-red-600 dark:text-red-400";

// ======================================================
// HELPERS
// ======================================================

function toISODateTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Please enter a valid date and time.");
  }

  return date.toISOString();
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return new Intl.DateTimeFormat("en-ET", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getStatusClass(status: EventStatus): string {
  switch (status) {
    case "PUBLISHED":
      return "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300";
    case "DRAFT":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300";
    case "COMPLETED":
      return "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300";
    case "CANCELLED":
      return "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300";
  }
}

function getListResults<T>(data: T[] | PaginatedResponse<T>): T[] {
  return Array.isArray(data) ? data : (data.results ?? []);
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as Record<string, unknown> | undefined;

    const message = data?.detail ?? data?.message;

    if (message) return String(message);

    if (error.response?.status === 401) {
      return "Please log in again.";
    }

    if (error.response?.status === 403) {
      return "You do not have permission to perform this action.";
    }
  }

  return error instanceof Error ? error.message : fallback;
}

// ======================================================
// MAIN PAGE
// ======================================================

export default function EventPage() {
  // ----------------------------------------------------
  // EVENT STATE
  // ----------------------------------------------------

  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isSubmittingEvent, setIsSubmittingEvent] = useState(false);

  const [eventForm, setEventForm] = useState<EventFormValues>(initialEventForm);

  const [eventErrors, setEventErrors] = useState<EventErrors>({});

  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);

  const [statusDraft, setStatusDraft] = useState<EventStatus>("DRAFT");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isGeneratingInventory, setIsGeneratingInventory] = useState(false);

  // ----------------------------------------------------
  // TICKET PACKAGE STATE
  // ----------------------------------------------------

  const [packages, setPackages] = useState<TicketPackage[]>([]);
  const [isLoadingPackages, setIsLoadingPackages] = useState(true);
  const [isRefreshingPackages, setIsRefreshingPackages] = useState(false);

  const [isPackageModalOpen, setIsPackageModalOpen] = useState(false);
  const [isSubmittingPackage, setIsSubmittingPackage] = useState(false);

  const [packageForm, setPackageForm] =
    useState<PackageFormValues>(initialPackageForm);

  const [packageErrors, setPackageErrors] = useState<PackageErrors>({});

  // ----------------------------------------------------
  // LOAD EVENTS
  // GET /api/v1/events/manage/
  // ----------------------------------------------------

  const loadEvents = useCallback(async (initial = false) => {
    try {
      if (initial) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      const response = await api.get<Event[] | PaginatedResponse<Event>>(
        "/events/manage/",
      );

      setEvents(getListResults(response.data));
    } catch (error) {
      console.error("Load Events Error:", error);
      toast.error(getErrorMessage(error, "Unable to load events."));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // ----------------------------------------------------
  // LOAD TICKET PACKAGES
  // GET /api/v1/events/manage/packages/
  // ----------------------------------------------------

  const loadPackages = useCallback(async (initial = false) => {
    try {
      if (initial) {
        setIsLoadingPackages(true);
      } else {
        setIsRefreshingPackages(true);
      }

      const response = await api.get<
        TicketPackage[] | PaginatedResponse<TicketPackage>
      >("/events/manage/packages/");

      setPackages(getListResults(response.data));
    } catch (error) {
      console.error("Load Ticket Packages Error:", error);
      toast.error(getErrorMessage(error, "Unable to load ticket packages."));
    } finally {
      setIsLoadingPackages(false);
      setIsRefreshingPackages(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents(true);
    void loadPackages(true);
  }, [loadEvents, loadPackages]);

  // ----------------------------------------------------
  // EVENT FORM HANDLERS
  // ----------------------------------------------------

  const handleEventChange = (field: EventFormField, value: string) => {
    setEventForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setEventErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));
  };

  const resetEventForm = () => {
    setEventForm(initialEventForm);
    setEventErrors({});
  };

  const openEventModal = () => {
    resetEventForm();
    setIsEventModalOpen(true);
  };

  const closeEventModal = () => {
    if (isSubmittingEvent) return;

    setIsEventModalOpen(false);
    resetEventForm();
  };

  // ----------------------------------------------------
  // CREATE EVENT
  // POST /api/v1/events/manage/
  // ----------------------------------------------------

  const handleCreateEvent = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const result = eventSchema.safeParse(eventForm);

    if (!result.success) {
      const nextErrors: EventErrors = {};

      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as EventFormField;

        if (field && !nextErrors[field]) {
          nextErrors[field] = issue.message;
        }
      });

      setEventErrors(nextErrors);
      toast.error("Please correct the event form.");
      return;
    }

    setIsSubmittingEvent(true);
    setEventErrors({});

    try {
      const payload = {
        title: result.data.title,
        description: result.data.description,
        location: result.data.location,
        ticketPrice: result.data.ticketPrice,
        currency: "ETB",
        capacity: result.data.capacity,
        startDate: toISODateTime(result.data.startDate),
        endDate: toISODateTime(result.data.endDate),
        salesStart: toISODateTime(result.data.salesStart),
        salesEnd: toISODateTime(result.data.salesEnd),
        status: result.data.status,
      };

      await initializeCsrf();
      await api.post("/events/manage/", payload);

      toast.success("Event created successfully.");

      setIsEventModalOpen(false);
      resetEventForm();

      await loadEvents();
    } catch (error) {
      console.error("Create Event Error:", error);

      if (axios.isAxiosError(error) && error.response?.data) {
        const data = error.response.data as Record<string, unknown>;
        const nextErrors: EventErrors = {};

        const fields: EventFormField[] = [
          "title",
          "description",
          "location",
          "ticketPrice",
          "capacity",
          "startDate",
          "endDate",
          "salesStart",
          "salesEnd",
          "status",
        ];

        fields.forEach((field) => {
          const value = data[field];

          if (Array.isArray(value) && value.length) {
            nextErrors[field] = String(value[0]);
          } else if (typeof value === "string") {
            nextErrors[field] = value;
          }
        });

        setEventErrors(nextErrors);
      }

      toast.error(getErrorMessage(error, "Unable to create event."));
    } finally {
      setIsSubmittingEvent(false);
    }
  };

  // ----------------------------------------------------
  // VIEW EVENT DETAILS
  // GET /api/v1/events/manage/{id}/
  // ----------------------------------------------------

  const handleViewDetails = async (id: string) => {
    setSelectedEvent(null);
    setIsDetailLoading(true);

    try {
      const response = await api.get<Event>(`/events/manage/${id}/`);

      setSelectedEvent(response.data);
      setStatusDraft(response.data.status);
    } catch (error) {
      console.error("Event Detail Error:", error);
      toast.error(getErrorMessage(error, "Unable to load event details."));
    } finally {
      setIsDetailLoading(false);
    }
  };

  // ----------------------------------------------------
  // UPDATE EVENT STATUS
  // PATCH /api/v1/events/manage/{id}/
  // ----------------------------------------------------

  const handleUpdateStatus = async () => {
    if (!selectedEvent) return;

    if (statusDraft === selectedEvent.status) {
      toast.info("No status changes to save.");
      return;
    }

    setIsUpdatingStatus(true);

    try {
      await initializeCsrf();

      const response = await api.patch<Event>(
        `/events/manage/${selectedEvent.id}/`,
        { status: statusDraft },
      );

      setSelectedEvent(response.data);
      setStatusDraft(response.data.status);

      toast.success("Event status updated.");

      await loadEvents();
    } catch (error) {
      console.error("Update Event Status Error:", error);
      toast.error(getErrorMessage(error, "Unable to update event status."));
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // ----------------------------------------------------
  // GENERATE TICKET INVENTORY
  // POST /api/v1/events/manage/{id}/generate-inventory/
  // ----------------------------------------------------

  const handleGenerateInventory = async () => {
    if (!selectedEvent) return;

    if (selectedEvent.status !== "DRAFT") {
      toast.error("Inventory generation is only available for draft events.");
      return;
    }

    if (
      !window.confirm(`Generate ticket inventory for "${selectedEvent.title}"?`)
    ) {
      return;
    }

    setIsGeneratingInventory(true);

    try {
      await initializeCsrf();

      const response = await api.post<InventoryResponse>(
        `/events/manage/${selectedEvent.id}/generate-inventory/`,
      );

      toast.success(
        response.data.message ??
          `${response.data.generated_tickets ?? "Ticket"} inventory generated.`,
      );

      await loadEvents();
      await loadPackages();

      const detailResponse = await api.get<Event>(
        `/events/manage/${selectedEvent.id}/`,
      );

      setSelectedEvent(detailResponse.data);
      setStatusDraft(detailResponse.data.status);
    } catch (error) {
      console.error("Generate Inventory Error:", error);
      toast.error(
        getErrorMessage(error, "Unable to generate ticket inventory."),
      );
    } finally {
      setIsGeneratingInventory(false);
    }
  };

  // ----------------------------------------------------
  // TICKET PACKAGE FORM HANDLERS
  // ----------------------------------------------------

  const handlePackageChange = (
    field: PackageFormField,
    value: string | boolean,
  ) => {
    setPackageForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setPackageErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));
  };

  const openPackageModal = () => {
    setPackageErrors({});
    setPackageForm({
      ...initialPackageForm,
      event: events[0]?.id ?? "",
    });
    setIsPackageModalOpen(true);
  };

  const closePackageModal = () => {
    if (isSubmittingPackage) return;

    setIsPackageModalOpen(false);
    setPackageForm(initialPackageForm);
    setPackageErrors({});
  };

  // ----------------------------------------------------
  // CREATE TICKET PACKAGE
  // POST /api/v1/events/manage/packages/
  // ----------------------------------------------------

  const handleCreatePackage = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const result = packageSchema.safeParse({
      ...packageForm,
      quantity: packageForm.quantity,
    });

    if (!result.success) {
      const nextErrors: PackageErrors = {};

      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as PackageFormField;

        if (field && !nextErrors[field]) {
          nextErrors[field] = issue.message;
        }
      });

      setPackageErrors(nextErrors);
      toast.error("Please correct the ticket package form.");
      return;
    }

    setIsSubmittingPackage(true);
    setPackageErrors({});

    try {
      // totalPrice is read-only in your Django serializer.
      // Do not send it from the frontend.
      const payload = {
        event: result.data.event,
        name: result.data.name,
        quantity: result.data.quantity,
        is_active: result.data.is_active,
      };

      await initializeCsrf();

      await api.post("/events/manage/packages/", payload);

      toast.success("Ticket package created successfully.");

      setIsPackageModalOpen(false);
      setPackageForm(initialPackageForm);

      await loadPackages();
    } catch (error) {
      console.error("Create Ticket Package Error:", error);

      if (axios.isAxiosError(error) && error.response?.data) {
        const data = error.response.data as Record<string, unknown>;
        const nextErrors: PackageErrors = {};

        const fields: PackageFormField[] = [
          "event",
          "name",
          "quantity",
          "is_active",
        ];

        fields.forEach((field) => {
          const value = data[field];

          if (Array.isArray(value) && value.length) {
            nextErrors[field] = String(value[0]);
          } else if (typeof value === "string") {
            nextErrors[field] = value;
          }
        });

        setPackageErrors(nextErrors);
      }

      toast.error(getErrorMessage(error, "Unable to create ticket package."));
    } finally {
      setIsSubmittingPackage(false);
    }
  };

  // ====================================================
  // RENDER
  // ====================================================

  return (
    <div className="space-y-10">
      {/* ================================================
          EVENT MANAGEMENT HEADER
      ================================================= */}

      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
            Event Management
          </h1>

          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Create events, manage event statuses, and generate ticket inventory.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadEvents()}
            disabled={isRefreshing}
            className={secondaryButtonClass}
          >
            <RefreshCw
              size={16}
              className={isRefreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={openEventModal}
            className={buttonClass}
          >
            <Plus size={17} />
            Add Event
          </button>
        </div>
      </section>

      {/* ================================================
          EVENT TABLE
      ================================================= */}

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 p-5 dark:border-zinc-800">
          <h2 className="font-bold text-zinc-900 dark:text-white">
            All Events
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            {events.length} events loaded
          </p>
        </div>

        {isLoading ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            Loading events...
          </div>
        ) : events.length === 0 ? (
          <div className="p-10 text-center">
            <CalendarDays size={35} className="mx-auto text-zinc-400" />
            <h3 className="mt-4 font-semibold text-zinc-900 dark:text-white">
              No events found
            </h3>
            <button
              type="button"
              onClick={openEventModal}
              className={`${buttonClass} mt-5`}
            >
              <Plus size={17} />
              Create Event
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-zinc-50 text-xs uppercase text-zinc-500 dark:bg-zinc-800">
                <tr>
                  <th className="px-5 py-4">Event</th>
                  <th className="px-5 py-4">Location</th>
                  <th className="px-5 py-4">Price</th>
                  <th className="px-5 py-4">Capacity</th>
                  <th className="px-5 py-4">Event Date</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {events.map((event) => (
                  <tr key={event.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-zinc-900 dark:text-white">
                        {event.title}
                      </p>
                      <p className="mt-1 max-w-xs truncate text-xs text-zinc-500">
                        {event.description || "No description"}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-zinc-600 dark:text-zinc-300">
                      <span className="flex items-center gap-2">
                        <MapPin size={15} />
                        {event.location || "Not specified"}
                      </span>
                    </td>

                    <td className="px-5 py-4 font-medium text-zinc-900 dark:text-white">
                      {event.ticketPrice} {event.currency}
                    </td>

                    <td className="px-5 py-4 text-zinc-600 dark:text-zinc-300">
                      <span className="flex items-center gap-2">
                        <Users size={15} />
                        {event.capacity}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-zinc-600 dark:text-zinc-300">
                      {formatDate(event.startDate)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(event.status)}`}
                      >
                        {event.status}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => void handleViewDetails(event.id)}
                        className={secondaryButtonClass}
                      >
                        <Eye size={15} />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ================================================
          TICKET PACKAGE MANAGEMENT HEADER
      ================================================= */}

      <section className="flex flex-col justify-between gap-4 border-t border-zinc-200 pt-8 sm:flex-row sm:items-center dark:border-zinc-800">
        <div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">
            Ticket Package Management
          </h2>

          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Create and manage ticket packages for your events.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadPackages()}
            disabled={isRefreshingPackages}
            className={secondaryButtonClass}
          >
            <RefreshCw
              size={16}
              className={isRefreshingPackages ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={openPackageModal}
            disabled={events.length === 0}
            className={buttonClass}
          >
            <Plus size={17} />
            Add Package
          </button>
        </div>
      </section>

      {/* ================================================
          TICKET PACKAGE TABLE
      ================================================= */}

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 p-5 dark:border-zinc-800">
          <h3 className="font-bold text-zinc-900 dark:text-white">
            All Ticket Packages
          </h3>

          <p className="mt-1 text-sm text-zinc-500">
            {packages.length} packages loaded
          </p>
        </div>

        {isLoadingPackages ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            Loading ticket packages...
          </div>
        ) : packages.length === 0 ? (
          <div className="p-10 text-center">
            <Package size={35} className="mx-auto text-zinc-400" />

            <h3 className="mt-4 font-semibold text-zinc-900 dark:text-white">
              No ticket packages found
            </h3>

            <p className="mt-2 text-sm text-zinc-500">
              Create a package and assign it to an event.
            </p>

            <button
              type="button"
              onClick={openPackageModal}
              disabled={events.length === 0}
              className={`${buttonClass} mt-5`}
            >
              <Plus size={17} />
              Create Package
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="bg-zinc-50 text-xs uppercase text-zinc-500 dark:bg-zinc-800">
                <tr>
                  <th className="px-5 py-4">Package</th>
                  <th className="px-5 py-4">Event</th>
                  <th className="px-5 py-4">Quantity</th>
                  <th className="px-5 py-4">Total Price</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Created</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {packages.map((ticketPackage) => {
                  const relatedEvent = events.find(
                    (event) => event.id === ticketPackage.event,
                  );

                  return (
                    <tr key={ticketPackage.id}>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="rounded-lg bg-purple-100 p-2 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                            <Ticket size={17} />
                          </div>

                          <span className="font-semibold text-zinc-900 dark:text-white">
                            {ticketPackage.name}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-zinc-600 dark:text-zinc-300">
                        {relatedEvent?.title ?? ticketPackage.event}
                      </td>

                      <td className="px-5 py-4 text-zinc-600 dark:text-zinc-300">
                        {ticketPackage.quantity} tickets
                      </td>

                      <td className="px-5 py-4 font-semibold text-zinc-900 dark:text-white">
                        {ticketPackage.totalPrice} ETB
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={
                            ticketPackage.is_active
                              ? "rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700 dark:bg-green-950 dark:text-green-300"
                              : "rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                          }
                        >
                          {ticketPackage.is_active ? "ACTIVE" : "INACTIVE"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-zinc-500">
                        {formatDate(ticketPackage.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ================================================
          CREATE EVENT MODAL
      ================================================= */}

      {isEventModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeEventModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-event-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2
                  id="create-event-title"
                  className="text-lg font-bold text-zinc-900 dark:text-white"
                >
                  Create New Event
                </h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Enter event information and schedule.
                </p>
              </div>

              <button
                type="button"
                onClick={closeEventModal}
                disabled={isSubmittingEvent}
                aria-label="Close event modal"
                className="rounded-lg p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleCreateEvent}
              noValidate
              className="mt-6 space-y-5"
            >
              <div>
                <label htmlFor="event-title" className={labelClass}>
                  Event title *
                </label>
                <input
                  id="event-title"
                  value={eventForm.title}
                  onChange={(e) => handleEventChange("title", e.target.value)}
                  className={inputClass}
                  placeholder="Enter event title"
                  maxLength={200}
                />
                {eventErrors.title && (
                  <p className={errorClass}>{eventErrors.title}</p>
                )}
              </div>

              <div>
                <label htmlFor="event-description" className={labelClass}>
                  Description
                </label>
                <textarea
                  id="event-description"
                  value={eventForm.description}
                  onChange={(e) =>
                    handleEventChange("description", e.target.value)
                  }
                  className={inputClass}
                  rows={4}
                  maxLength={10000}
                  placeholder="Describe your event..."
                />
                {eventErrors.description && (
                  <p className={errorClass}>{eventErrors.description}</p>
                )}
              </div>

              <div>
                <label htmlFor="event-location" className={labelClass}>
                  Location
                </label>
                <input
                  id="event-location"
                  value={eventForm.location}
                  onChange={(e) =>
                    handleEventChange("location", e.target.value)
                  }
                  className={inputClass}
                  placeholder="Ambo University, Main Hall"
                  maxLength={255}
                />
                {eventErrors.location && (
                  <p className={errorClass}>{eventErrors.location}</p>
                )}
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="event-price" className={labelClass}>
                    Ticket price (ETB) *
                  </label>
                  <input
                    id="event-price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={eventForm.ticketPrice}
                    onChange={(e) =>
                      handleEventChange("ticketPrice", e.target.value)
                    }
                    className={inputClass}
                    placeholder="200.00"
                  />
                  {eventErrors.ticketPrice && (
                    <p className={errorClass}>{eventErrors.ticketPrice}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="event-capacity" className={labelClass}>
                    Capacity *
                  </label>
                  <input
                    id="event-capacity"
                    type="number"
                    min="1"
                    step="1"
                    value={eventForm.capacity}
                    onChange={(e) =>
                      handleEventChange("capacity", e.target.value)
                    }
                    className={inputClass}
                    placeholder="1000"
                  />
                  {eventErrors.capacity && (
                    <p className={errorClass}>{eventErrors.capacity}</p>
                  )}
                </div>
              </div>

              <div>
                <label className={labelClass}>Currency</label>
                <input
                  value="ETB"
                  disabled
                  className={`${inputClass} opacity-70`}
                />
              </div>

              <div>
                <label htmlFor="event-status-create" className={labelClass}>
                  Event status
                </label>
                <select
                  id="event-status-create"
                  value={eventForm.status}
                  onChange={(e) => handleEventChange("status", e.target.value)}
                  className={inputClass}
                >
                  {EVENT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
                <h3 className="font-bold text-zinc-900 dark:text-white">
                  Event Schedule
                </h3>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="event-start" className={labelClass}>
                      Event starts *
                    </label>
                    <input
                      id="event-start"
                      type="datetime-local"
                      value={eventForm.startDate}
                      onChange={(e) =>
                        handleEventChange("startDate", e.target.value)
                      }
                      className={inputClass}
                    />
                    {eventErrors.startDate && (
                      <p className={errorClass}>{eventErrors.startDate}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="event-end" className={labelClass}>
                      Event ends *
                    </label>
                    <input
                      id="event-end"
                      type="datetime-local"
                      value={eventForm.endDate}
                      onChange={(e) =>
                        handleEventChange("endDate", e.target.value)
                      }
                      className={inputClass}
                    />
                    {eventErrors.endDate && (
                      <p className={errorClass}>{eventErrors.endDate}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
                <h3 className="font-bold text-zinc-900 dark:text-white">
                  Ticket Sales Schedule
                </h3>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="sales-start" className={labelClass}>
                      Sales start *
                    </label>
                    <input
                      id="sales-start"
                      type="datetime-local"
                      value={eventForm.salesStart}
                      onChange={(e) =>
                        handleEventChange("salesStart", e.target.value)
                      }
                      className={inputClass}
                    />
                    {eventErrors.salesStart && (
                      <p className={errorClass}>{eventErrors.salesStart}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="sales-end" className={labelClass}>
                      Sales end *
                    </label>
                    <input
                      id="sales-end"
                      type="datetime-local"
                      value={eventForm.salesEnd}
                      onChange={(e) =>
                        handleEventChange("salesEnd", e.target.value)
                      }
                      className={inputClass}
                    />
                    {eventErrors.salesEnd && (
                      <p className={errorClass}>{eventErrors.salesEnd}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse justify-end gap-3 border-t border-zinc-200 pt-5 sm:flex-row dark:border-zinc-800">
                <button
                  type="button"
                  onClick={closeEventModal}
                  disabled={isSubmittingEvent}
                  className={secondaryButtonClass}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmittingEvent}
                  className={buttonClass}
                >
                  {isSubmittingEvent ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus size={17} />
                      Create Event
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================
          EVENT DETAILS MODAL
      ================================================= */}

      {(isDetailLoading || selectedEvent) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isDetailLoading) {
              setSelectedEvent(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-detail-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <h2
                id="event-detail-title"
                className="text-lg font-bold text-zinc-900 dark:text-white"
              >
                Event Details
              </h2>

              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Close event details"
                className="rounded-lg p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X size={20} />
              </button>
            </div>

            {isDetailLoading ? (
              <div className="py-16 text-center text-sm text-zinc-500">
                Loading event details...
              </div>
            ) : selectedEvent ? (
              <div className="mt-6 space-y-5">
                <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-800">
                  <h3 className="text-xl font-bold text-zinc-900 dark:text-white">
                    {selectedEvent.title}
                  </h3>

                  <span
                    className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(selectedEvent.status)}`}
                  >
                    {selectedEvent.status}
                  </span>

                  <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-300">
                    {selectedEvent.description || "No description"}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                    <p className="text-xs text-zinc-500">Ticket price</p>
                    <p className="mt-2 font-bold text-zinc-900 dark:text-white">
                      {selectedEvent.ticketPrice} {selectedEvent.currency}
                    </p>
                  </div>

                  <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                    <p className="text-xs text-zinc-500">Capacity</p>
                    <p className="mt-2 font-bold text-zinc-900 dark:text-white">
                      {selectedEvent.capacity} tickets
                    </p>
                  </div>

                  <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                    <p className="text-xs text-zinc-500">Location</p>
                    <p className="mt-2 font-semibold text-zinc-900 dark:text-white">
                      {selectedEvent.location || "Not specified"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                    <p className="text-xs text-zinc-500">Event starts</p>
                    <p className="mt-2 font-semibold text-zinc-900 dark:text-white">
                      {formatDate(selectedEvent.startDate)}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                  <h3 className="font-bold text-zinc-900 dark:text-white">
                    Schedule
                  </h3>

                  <div className="mt-4 space-y-3 text-sm">
                    {[
                      ["Event starts", selectedEvent.startDate],
                      ["Event ends", selectedEvent.endDate],
                      ["Sales start", selectedEvent.salesStart],
                      ["Sales end", selectedEvent.salesEnd],
                    ].map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-4">
                        <span className="text-zinc-500">{label}</span>
                        <span className="text-right font-medium text-zinc-900 dark:text-white">
                          {formatDate(value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* UPDATE STATUS */}

                <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                  <h3 className="font-bold text-zinc-900 dark:text-white">
                    Update Event Status
                  </h3>

                  <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <select
                      value={statusDraft}
                      onChange={(e) =>
                        setStatusDraft(e.target.value as EventStatus)
                      }
                      className={inputClass}
                    >
                      {EVENT_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => void handleUpdateStatus()}
                      disabled={
                        isUpdatingStatus || statusDraft === selectedEvent.status
                      }
                      className={buttonClass}
                    >
                      {isUpdatingStatus ? (
                        <RefreshCw size={16} className="animate-spin" />
                      ) : (
                        <Save size={16} />
                      )}
                      Save Status
                    </button>
                  </div>
                </div>

                {/* GENERATE INVENTORY */}

                <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-purple-100 p-3 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                      <Ticket size={20} />
                    </div>

                    <div>
                      <h3 className="font-bold text-zinc-900 dark:text-white">
                        Ticket Inventory
                      </h3>
                      <p className="mt-1 text-xs text-zinc-500">
                        Generate tickets based on event capacity.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleGenerateInventory()}
                    disabled={
                      isGeneratingInventory || selectedEvent.status !== "DRAFT"
                    }
                    className={`${buttonClass} mt-4 w-full`}
                  >
                    {isGeneratingInventory ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : (
                      <Ticket size={17} />
                    )}
                    {isGeneratingInventory
                      ? "Generating..."
                      : "Generate Ticket Inventory"}
                  </button>

                  {selectedEvent.status !== "DRAFT" && (
                    <p className="mt-2 text-xs text-amber-600">
                      Inventory generation is available only for draft events.
                    </p>
                  )}
                </div>

                <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
                  <p className="text-xs text-zinc-500">Event ID</p>
                  <p className="mt-1 break-all font-mono text-xs text-zinc-500">
                    {selectedEvent.id}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* ================================================
          CREATE TICKET PACKAGE MODAL
      ================================================= */}

      {isPackageModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closePackageModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-package-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7 dark:bg-zinc-900"
          >
            {/* MODAL HEADER */}

            <div className="flex items-center justify-between">
              <div>
                <h2
                  id="create-package-title"
                  className="text-lg font-bold text-zinc-900 dark:text-white"
                >
                  Create Ticket Package
                </h2>

                <p className="mt-1 text-xs text-zinc-500">
                  Assign a ticket package to an event.
                </p>
              </div>

              <button
                type="button"
                onClick={closePackageModal}
                disabled={isSubmittingPackage}
                aria-label="Close package modal"
                className="rounded-lg p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X size={20} />
              </button>
            </div>

            {/* PACKAGE FORM */}

            <form
              onSubmit={handleCreatePackage}
              noValidate
              className="mt-6 space-y-5"
            >
              {/* SELECT EVENT */}

              <div>
                <label htmlFor="package-event" className={labelClass}>
                  Select Event *
                </label>

                <select
                  id="package-event"
                  value={packageForm.event}
                  onChange={(e) => handlePackageChange("event", e.target.value)}
                  className={inputClass}
                >
                  <option value="">Choose an event</option>

                  {events.map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.title} — {event.status}
                    </option>
                  ))}
                </select>

                {packageErrors.event && (
                  <p className={errorClass}>{packageErrors.event}</p>
                )}
              </div>

              {/* PACKAGE NAME */}

              <div>
                <label htmlFor="package-name" className={labelClass}>
                  Package Name *
                </label>

                <input
                  id="package-name"
                  type="text"
                  value={packageForm.name}
                  onChange={(e) => handlePackageChange("name", e.target.value)}
                  className={inputClass}
                  placeholder="Example: VIP Package"
                  maxLength={200}
                />

                {packageErrors.name && (
                  <p className={errorClass}>{packageErrors.name}</p>
                )}
              </div>

              {/* PACKAGE QUANTITY */}

              <div>
                <label htmlFor="package-quantity" className={labelClass}>
                  Ticket Quantity *
                </label>

                <input
                  id="package-quantity"
                  type="number"
                  min="1"
                  max="10"
                  step="1"
                  value={packageForm.quantity}
                  onChange={(e) =>
                    handlePackageChange("quantity", e.target.value)
                  }
                  className={inputClass}
                  placeholder="Example: 5"
                />

                {packageErrors.quantity && (
                  <p className={errorClass}>{packageErrors.quantity}</p>
                )}

                <p className="mt-1 text-xs text-zinc-500">
                  Your current frontend validation allows up to 10 tickets per
                  package.
                </p>
              </div>

              {/* PACKAGE ACTIVE STATUS */}

              <div>
                <label htmlFor="package-active" className={labelClass}>
                  Package Status
                </label>

                <select
                  id="package-active"
                  value={packageForm.is_active ? "true" : "false"}
                  onChange={(e) =>
                    handlePackageChange("is_active", e.target.value === "true")
                  }
                  className={inputClass}
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>

                {packageErrors.is_active && (
                  <p className={errorClass}>{packageErrors.is_active}</p>
                )}
              </div>

              {/* PRICE INFORMATION */}

              <div className="rounded-xl bg-purple-50 p-4 dark:bg-purple-950/30">
                <div className="flex items-start gap-3">
                  <Ticket
                    size={20}
                    className="mt-1 text-purple-700 dark:text-purple-300"
                  />

                  <div>
                    <h3 className="text-sm font-bold text-purple-900 dark:text-purple-200">
                      Package Total Price
                    </h3>

                    <p className="mt-1 text-xs leading-5 text-purple-800 dark:text-purple-300">
                      Your backend serializer calculates and returns totalPrice
                      as a read-only field. The frontend does not submit this
                      value.
                    </p>
                  </div>
                </div>
              </div>

              {/* FORM ACTIONS */}

              <div className="flex flex-col-reverse justify-end gap-3 border-t border-zinc-200 pt-5 sm:flex-row dark:border-zinc-800">
                <button
                  type="button"
                  onClick={closePackageModal}
                  disabled={isSubmittingPackage}
                  className={secondaryButtonClass}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmittingPackage || events.length === 0}
                  className={buttonClass}
                >
                  {isSubmittingPackage ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Creating Package...
                    </>
                  ) : (
                    <>
                      <Plus size={17} />
                      Create Package
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
