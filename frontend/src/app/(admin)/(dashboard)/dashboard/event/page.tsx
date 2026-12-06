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
} from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import axios from "axios";

import api, { initializeCsrf } from "@/lib/axios";

// ======================================================
// EVENT STATUS
// ======================================================

const EVENT_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "CANCELLED",
  "COMPLETED",
] as const;

type EventStatus = (typeof EVENT_STATUSES)[number];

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

    default:
      return "bg-zinc-100 text-zinc-600";
  }
}

// ======================================================
// EVENT FORM SCHEMA
// ======================================================

const eventCreateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Title must contain at least 3 characters.")
      .max(200, "Title cannot exceed 200 characters."),

    description: z
      .string()
      .trim()
      .max(10000, "Description cannot exceed 10000 characters."),

    location: z
      .string()
      .trim()
      .max(255, "Location cannot exceed 255 characters."),

    ticketPrice: z.coerce
      .number()
      .finite("Enter a valid ticket price.")
      .positive("Ticket price must be greater than zero.")
      .max(9999999999.99, "Ticket price is too large.")
      .refine(
        (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8,
        "Ticket price can have at most 2 decimal places.",
      ),

    currency: z.literal("ETB"),

    capacity: z.coerce
      .number()
      .int("Capacity must be a whole number.")
      .positive("Capacity must be greater than zero.")
      .max(2147483647, "Capacity is too large."),

    startDate: z.string().min(1, "Event start date is required."),
    endDate: z.string().min(1, "Event end date is required."),
    salesStart: z.string().min(1, "Sales start date is required."),
    salesEnd: z.string().min(1, "Sales end date is required."),

    status: z.enum(EVENT_STATUSES),
  })
  .superRefine((data, ctx) => {
    const startDate = Date.parse(data.startDate);
    const endDate = Date.parse(data.endDate);
    const salesStart = Date.parse(data.salesStart);
    const salesEnd = Date.parse(data.salesEnd);

    if (
      !Number.isFinite(startDate) ||
      !Number.isFinite(endDate) ||
      !Number.isFinite(salesStart) ||
      !Number.isFinite(salesEnd)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["startDate"],
        message: "Please provide valid dates.",
      });

      return;
    }

    if (endDate <= startDate) {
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

    if (salesStart >= startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["salesStart"],
        message: "Ticket sales must start before the event.",
      });
    }

    if (salesEnd > startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["salesEnd"],
        message: "Ticket sales must end before or at event start.",
      });
    }
  });

// ======================================================
// FORM TYPES
// ======================================================

interface EventFormValues {
  title: string;
  description: string;
  location: string;
  ticketPrice: string;
  currency: "ETB";
  capacity: string;
  startDate: string;
  endDate: string;
  salesStart: string;
  salesEnd: string;
  status: EventStatus;
}

type EventFormField = keyof EventFormValues;

type FormErrors = Partial<Record<EventFormField, string>>;

// ======================================================
// API TYPES
// ======================================================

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

interface EventCreateRequest {
  title: string;
  description: string;
  location: string;
  ticketPrice: number;
  currency: "ETB";
  capacity: number;
  startDate: string;
  endDate: string;
  salesStart: string;
  salesEnd: string;
  status: EventStatus;
}

interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

type EventManagementResponse = PaginatedResponse<Event>;

interface InventoryResponse {
  success: boolean;
  message?: string;
  event_id?: string;
  capacity?: number;
  generated_tickets?: number;
}

// ======================================================
// INITIAL FORM VALUES
// ======================================================

const initialFormData: EventFormValues = {
  title: "",
  description: "",
  location: "",
  ticketPrice: "",
  currency: "ETB",
  capacity: "",
  startDate: "",
  endDate: "",
  salesStart: "",
  salesEnd: "",
  status: "DRAFT",
};

// ======================================================
// DATE HELPERS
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

// ======================================================
// BACKEND ERROR HELPER
// ======================================================

function getBackendFieldErrors(data: unknown): FormErrors {
  const result: FormErrors = {};

  if (!data || typeof data !== "object") {
    return result;
  }

  const response = data as Record<string, unknown>;

  const fields: EventFormField[] = [
    "title",
    "description",
    "location",
    "ticketPrice",
    "currency",
    "capacity",
    "startDate",
    "endDate",
    "salesStart",
    "salesEnd",
    "status",
  ];

  fields.forEach((field) => {
    const message = response[field];

    if (Array.isArray(message) && message.length > 0) {
      result[field] = String(message[0]);
    } else if (typeof message === "string") {
      result[field] = message;
    }
  });

  return result;
}

// ======================================================
// MAIN EVENT MANAGEMENT PAGE
// ======================================================

export default function EventPage() {
  // ----------------------------------------------------
  // STATE
  // ----------------------------------------------------

  const [events, setEvents] = useState<Event[]>([]);

  const [formData, setFormData] = useState<EventFormValues>(initialFormData);

  const [errors, setErrors] = useState<FormErrors>({});

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isLoading, setIsLoading] = useState(true);

  const [isRefreshing, setIsRefreshing] = useState(false);

  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);

  const [isDetailLoading, setIsDetailLoading] = useState(false);

  const [statusDraft, setStatusDraft] = useState<EventStatus>("DRAFT");

  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [isGeneratingInventory, setIsGeneratingInventory] = useState(false);

  // ----------------------------------------------------
  // STYLES
  // ----------------------------------------------------

  const inputClass =
    "w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#A56BB8] focus:ring-2 focus:ring-[#A56BB8]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:placeholder:text-zinc-500";

  const buttonClass =
    "inline-flex items-center justify-center gap-2 rounded-xl border border-[#A56BB8] bg-[#A56BB8] px-4 py-3 text-sm font-bold text-white transition hover:border-[#89539F] hover:bg-[#89539F] disabled:cursor-not-allowed disabled:opacity-60";

  const secondaryButtonClass =
    "inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800";

  const labelClass =
    "mb-2 block text-sm font-semibold text-zinc-800 dark:text-zinc-200";

  const errorClass = "mt-1 text-xs text-red-600 dark:text-red-400";

  // ----------------------------------------------------
  // LOAD EVENTS
  // GET /api/v1/events/manage/
  // ----------------------------------------------------

  const loadEvents = useCallback(async () => {
    try {
      setIsRefreshing(true);

      const response = await api.get<EventManagementResponse | Event[]>(
        "/events/manage/",
      );

      const payload = response.data;

      // Supports both paginated and ordinary list responses.
      const eventResults = Array.isArray(payload)
        ? payload
        : (payload.results ?? []);

      setEvents(eventResults);
    } catch (error) {
      console.error("Load Events Error:", error);

      if (axios.isAxiosError(error) && error.response?.status === 401) {
        toast.error("Please log in again.");
      } else if (axios.isAxiosError(error) && error.response?.status === 403) {
        toast.error("You do not have permission to view events.");
      } else {
        toast.error("Unable to load events.");
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  // ----------------------------------------------------
  // FORM INPUT HANDLER
  // ----------------------------------------------------

  const handleChange = (field: EventFormField, value: string) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));
  };

  // ----------------------------------------------------
  // RESET FORM
  // ----------------------------------------------------

  const resetForm = () => {
    setFormData(initialFormData);
    setErrors({});
  };

  // ----------------------------------------------------
  // OPEN CREATE MODAL
  // ----------------------------------------------------

  const handleNewEvent = () => {
    resetForm();
    setIsModalOpen(true);
  };

  // ----------------------------------------------------
  // CLOSE CREATE MODAL
  // ----------------------------------------------------

  const handleCloseModal = () => {
    if (isSubmitting) return;

    setIsModalOpen(false);
    resetForm();
  };

  // ----------------------------------------------------
  // CREATE EVENT
  // POST /api/v1/events/manage/
  // ----------------------------------------------------

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const result = eventCreateSchema.safeParse(formData);

    if (!result.success) {
      const fieldErrors: FormErrors = {};

      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as EventFormField;

        if (field && !fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      });

      setErrors(fieldErrors);
      toast.error("Please correct the highlighted fields.");

      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const eventCreateData: EventCreateRequest = {
        title: result.data.title,
        description: result.data.description,
        location: result.data.location,
        ticketPrice: result.data.ticketPrice,
        currency: result.data.currency,
        capacity: result.data.capacity,

        startDate: toISODateTime(result.data.startDate),
        endDate: toISODateTime(result.data.endDate),

        salesStart: toISODateTime(result.data.salesStart),
        salesEnd: toISODateTime(result.data.salesEnd),

        status: result.data.status,
      };

      await initializeCsrf();

      await api.post("/events/manage/", eventCreateData);

      toast.success("Event created successfully.");

      setIsModalOpen(false);
      resetForm();

      await loadEvents();
    } catch (error) {
      console.error("Event Create Error:", error);

      if (axios.isAxiosError(error)) {
        const responseData = error.response?.data;

        if (error.response?.status === 401) {
          toast.error("Please log in again.");
          return;
        }

        if (error.response?.status === 403) {
          toast.error("You do not have permission to create events.");
          return;
        }

        if (responseData && typeof responseData === "object") {
          const backendErrors = getBackendFieldErrors(responseData);

          setErrors(backendErrors);

          const data = responseData as Record<string, unknown>;

          const generalMessage =
            data.detail ??
            (Array.isArray(data.non_field_errors)
              ? data.non_field_errors[0]
              : undefined) ??
            data.message;

          if (generalMessage) {
            toast.error(String(generalMessage));
          } else if (Object.keys(backendErrors).length > 0) {
            toast.error("Please correct the highlighted fields.");
          } else {
            toast.error("Unable to create the event.");
          }
        } else {
          toast.error("Unable to connect to the server.");
        }
      } else {
        toast.error(
          error instanceof Error
            ? error.message
            : "An unexpected error occurred.",
        );
      }
    } finally {
      setIsSubmitting(false);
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

      if (axios.isAxiosError(error) && error.response?.status === 403) {
        toast.error("You do not have permission to view this event.");
      } else {
        toast.error("Unable to load event details.");
      }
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
        {
          status: statusDraft,
        },
      );

      setSelectedEvent(response.data);
      setStatusDraft(response.data.status);

      toast.success("Event status updated successfully.");

      await loadEvents();
    } catch (error) {
      console.error("Update Event Status Error:", error);

      if (axios.isAxiosError(error)) {
        if (error.response?.status === 401) {
          toast.error("Please log in again.");
        } else if (error.response?.status === 403) {
          toast.error("You do not have permission to update this event.");
        } else {
          const data = error.response?.data as
            | Record<string, unknown>
            | undefined;

          const message = data?.detail ?? data?.message;

          toast.error(
            message ? String(message) : "Unable to update event status.",
          );
        }
      } else {
        toast.error("Unable to update event status.");
      }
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
      toast.error("Inventory can only be generated for draft events.");
      return;
    }

    const confirmed = window.confirm(
      `Generate ticket inventory for "${selectedEvent.title}"?`,
    );

    if (!confirmed) return;

    setIsGeneratingInventory(true);

    try {
      await initializeCsrf();

      const response = await api.post<InventoryResponse>(
        `/events/manage/${selectedEvent.id}/generate-inventory/`,
      );

      const generated = response.data.generated_tickets;

      toast.success(
        response.data.message ??
          (typeof generated === "number"
            ? `${generated} tickets generated successfully.`
            : "Ticket inventory generated successfully."),
      );

      await loadEvents();

      // Reload the selected event details after inventory generation.
      const detailResponse = await api.get<Event>(
        `/events/manage/${selectedEvent.id}/`,
      );

      setSelectedEvent(detailResponse.data);
      setStatusDraft(detailResponse.data.status);
    } catch (error) {
      console.error("Generate Inventory Error:", error);

      if (axios.isAxiosError(error)) {
        if (error.response?.status === 401) {
          toast.error("Please log in again.");
        } else if (error.response?.status === 403) {
          toast.error("You do not have permission to generate inventory.");
        } else {
          const data = error.response?.data as
            | Record<string, unknown>
            | undefined;

          const message = data?.detail ?? data?.message;

          toast.error(
            message ? String(message) : "Unable to generate ticket inventory.",
          );
        }
      } else {
        toast.error("Unable to generate ticket inventory.");
      }
    } finally {
      setIsGeneratingInventory(false);
    }
  };

  // ====================================================
  // UI
  // ====================================================

  return (
    <div className="space-y-8">
      {/* ================================================
          PAGE HEADER
      ================================================= */}

      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
            Event Management
          </h1>

          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Create events, manage event information, update statuses, and
            generate ticket inventory.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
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
            onClick={handleNewEvent}
            className={buttonClass}
          >
            <Plus size={18} />
            Add Event
          </button>
        </div>
      </section>

      {/* ================================================
          EVENT LIST
      ================================================= */}

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 p-5 dark:border-zinc-800">
          <h2 className="text-base font-bold text-zinc-900 dark:text-white">
            All Events
          </h2>

          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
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

            <p className="mt-2 text-sm text-zinc-500">
              Create your first event to get started.
            </p>

            <button
              type="button"
              onClick={handleNewEvent}
              className={`${buttonClass} mt-5`}
            >
              <Plus size={17} />
              Create Event
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-zinc-50 text-xs uppercase text-zinc-500 dark:bg-zinc-800/70 dark:text-zinc-400">
                <tr>
                  <th className="px-5 py-4 font-semibold">Event</th>
                  <th className="px-5 py-4 font-semibold">Location</th>
                  <th className="px-5 py-4 font-semibold">Price</th>
                  <th className="px-5 py-4 font-semibold">Capacity</th>
                  <th className="px-5 py-4 font-semibold">Event Date</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 text-right font-semibold">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {events.map((event) => (
                  <tr
                    key={event.id}
                    className="transition hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                  >
                    <td className="whitespace-nowrap px-5 py-4">
                      <p className="font-semibold text-zinc-900 dark:text-white">
                        {event.title}
                      </p>

                      <p className="mt-1 max-w-xs truncate text-xs text-zinc-500">
                        {event.description || "No description"}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <span className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
                        <MapPin size={15} />
                        {event.location || "Not specified"}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 font-medium text-zinc-900 dark:text-white">
                      {event.ticketPrice} {event.currency}
                    </td>

                    <td className="px-5 py-4">
                      <span className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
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

                    <td className="whitespace-nowrap px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => void handleViewDetails(event.id)}
                        aria-label={`View event ${event.title}`}
                        className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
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
          CREATE EVENT MODAL
      ================================================= */}

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseModal();
            }
          }}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl sm:p-7 dark:border-zinc-800 dark:bg-zinc-900"
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-modal-title"
          >
            {/* MODAL HEADER */}

            <div className="flex items-center justify-between gap-3">
              <div>
                <h2
                  id="event-modal-title"
                  className="text-lg font-bold text-zinc-900 dark:text-white"
                >
                  Create New Event
                </h2>

                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Enter the event information and schedule.
                </p>
              </div>

              <button
                type="button"
                onClick={handleCloseModal}
                disabled={isSubmitting}
                aria-label="Close event modal"
                className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
              >
                <X size={20} />
              </button>
            </div>

            {/* MODAL FORM */}

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
              {/* EVENT INFORMATION */}

              <div className="space-y-4">
                <div className="border-b border-zinc-200 pb-3 dark:border-zinc-800">
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                    Event Information
                  </h3>
                </div>

                {/* TITLE */}

                <div>
                  <label htmlFor="title" className={labelClass}>
                    Event title *
                  </label>

                  <input
                    id="title"
                    name="title"
                    type="text"
                    value={formData.title}
                    onChange={(e) => handleChange("title", e.target.value)}
                    placeholder="Enter event title"
                    maxLength={200}
                    required
                    aria-invalid={!!errors.title}
                    className={inputClass}
                  />

                  {errors.title && <p className={errorClass}>{errors.title}</p>}
                </div>

                {/* DESCRIPTION */}

                <div>
                  <label htmlFor="description" className={labelClass}>
                    Description
                  </label>

                  <textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={(e) =>
                      handleChange("description", e.target.value)
                    }
                    placeholder="Describe your event..."
                    rows={4}
                    maxLength={10000}
                    className={inputClass}
                  />

                  {errors.description && (
                    <p className={errorClass}>{errors.description}</p>
                  )}
                </div>

                {/* LOCATION */}

                <div>
                  <label htmlFor="location" className={labelClass}>
                    Location
                  </label>

                  <input
                    id="location"
                    name="location"
                    type="text"
                    value={formData.location}
                    onChange={(e) => handleChange("location", e.target.value)}
                    placeholder="Ambo University, Main Hall"
                    maxLength={255}
                    className={inputClass}
                  />

                  {errors.location && (
                    <p className={errorClass}>{errors.location}</p>
                  )}
                </div>

                {/* PRICE AND CAPACITY */}

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ticketPrice" className={labelClass}>
                      Ticket price (ETB) *
                    </label>

                    <input
                      id="ticketPrice"
                      name="ticketPrice"
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={formData.ticketPrice}
                      onChange={(e) =>
                        handleChange("ticketPrice", e.target.value)
                      }
                      placeholder="200.00"
                      required
                      aria-invalid={!!errors.ticketPrice}
                      className={inputClass}
                    />

                    {errors.ticketPrice && (
                      <p className={errorClass}>{errors.ticketPrice}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="capacity" className={labelClass}>
                      Event capacity *
                    </label>

                    <input
                      id="capacity"
                      name="capacity"
                      type="number"
                      min="1"
                      step="1"
                      value={formData.capacity}
                      onChange={(e) => handleChange("capacity", e.target.value)}
                      placeholder="1000"
                      required
                      aria-invalid={!!errors.capacity}
                      className={inputClass}
                    />

                    {errors.capacity && (
                      <p className={errorClass}>{errors.capacity}</p>
                    )}
                  </div>
                </div>

                {/* CURRENCY */}

                <div>
                  <label htmlFor="currency" className={labelClass}>
                    Currency
                  </label>

                  <input
                    id="currency"
                    type="text"
                    value="ETB"
                    disabled
                    className={`${inputClass} cursor-not-allowed opacity-70`}
                  />

                  <p className="mt-1 text-xs text-zinc-500">
                    Your backend currently supports ETB only.
                  </p>
                </div>

                {/* STATUS */}

                <div>
                  <label htmlFor="status" className={labelClass}>
                    Event status *
                  </label>

                  <select
                    id="status"
                    name="status"
                    value={formData.status}
                    onChange={(e) => handleChange("status", e.target.value)}
                    className={inputClass}
                  >
                    {EVENT_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>

                  {errors.status && (
                    <p className={errorClass}>{errors.status}</p>
                  )}
                </div>
              </div>

              {/* EVENT SCHEDULE */}

              <div className="space-y-4">
                <div className="border-b border-zinc-200 pb-3 dark:border-zinc-800">
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                    Event Schedule
                  </h3>

                  <p className="mt-1 text-xs text-zinc-500">
                    Set when the event begins and ends.
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="startDate" className={labelClass}>
                      Event starts *
                    </label>

                    <input
                      id="startDate"
                      name="startDate"
                      type="datetime-local"
                      value={formData.startDate}
                      onChange={(e) =>
                        handleChange("startDate", e.target.value)
                      }
                      required
                      className={inputClass}
                    />

                    {errors.startDate && (
                      <p className={errorClass}>{errors.startDate}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="endDate" className={labelClass}>
                      Event ends *
                    </label>

                    <input
                      id="endDate"
                      name="endDate"
                      type="datetime-local"
                      value={formData.endDate}
                      onChange={(e) => handleChange("endDate", e.target.value)}
                      required
                      className={inputClass}
                    />

                    {errors.endDate && (
                      <p className={errorClass}>{errors.endDate}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* TICKET SALES SCHEDULE */}

              <div className="space-y-4">
                <div className="border-b border-zinc-200 pb-3 dark:border-zinc-800">
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                    Ticket Sales Schedule
                  </h3>

                  <p className="mt-1 text-xs text-zinc-500">
                    Define when customers can purchase tickets.
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="salesStart" className={labelClass}>
                      Sales start *
                    </label>

                    <input
                      id="salesStart"
                      name="salesStart"
                      type="datetime-local"
                      value={formData.salesStart}
                      onChange={(e) =>
                        handleChange("salesStart", e.target.value)
                      }
                      required
                      className={inputClass}
                    />

                    {errors.salesStart && (
                      <p className={errorClass}>{errors.salesStart}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="salesEnd" className={labelClass}>
                      Sales end *
                    </label>

                    <input
                      id="salesEnd"
                      name="salesEnd"
                      type="datetime-local"
                      value={formData.salesEnd}
                      onChange={(e) => handleChange("salesEnd", e.target.value)}
                      required
                      className={inputClass}
                    />

                    {errors.salesEnd && (
                      <p className={errorClass}>{errors.salesEnd}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* FORM ACTIONS */}

              <div className="flex flex-col-reverse justify-end gap-3 border-t border-zinc-200 pt-5 sm:flex-row dark:border-zinc-800">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={isSubmitting}
                  className={secondaryButtonClass}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={buttonClass}
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Creating Event...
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
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedEvent(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-detail-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl sm:p-7 dark:border-zinc-800 dark:bg-zinc-900"
          >
            {/* DETAIL HEADER */}

            <div className="flex items-center justify-between gap-3">
              <div>
                <h2
                  id="event-detail-title"
                  className="text-lg font-bold text-zinc-900 dark:text-white"
                >
                  Event Details
                </h2>

                <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                  Event record information
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Close event details"
                className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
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
                {/* EVENT OVERVIEW */}

                <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-800/60">
                  <p className="text-xs text-zinc-500">Event title</p>

                  <h3 className="mt-2 text-2xl font-bold text-zinc-900 dark:text-white">
                    {selectedEvent.title}
                  </h3>

                  <span
                    className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(selectedEvent.status)}`}
                  >
                    {selectedEvent.status}
                  </span>

                  {selectedEvent.description && (
                    <p className="mt-4 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                      {selectedEvent.description}
                    </p>
                  )}
                </div>

                {/* EVENT INFORMATION */}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                    <p className="text-xs text-zinc-500">Ticket price</p>

                    <p className="mt-2 font-bold text-zinc-900 dark:text-white">
                      {selectedEvent.ticketPrice} {selectedEvent.currency}
                    </p>
                  </div>

                  <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                    <p className="text-xs text-zinc-500">Event capacity</p>

                    <p className="mt-2 font-bold text-zinc-900 dark:text-white">
                      {selectedEvent.capacity} tickets
                    </p>
                  </div>

                  <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                    <p className="text-xs text-zinc-500">Location</p>

                    <p className="mt-2 flex items-center gap-2 font-semibold text-zinc-900 dark:text-white">
                      <MapPin size={15} />
                      {selectedEvent.location || "Not specified"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                    <p className="text-xs text-zinc-500">Event start</p>

                    <p className="mt-2 flex items-center gap-2 font-semibold text-zinc-900 dark:text-white">
                      <CalendarDays size={15} />
                      {formatDate(selectedEvent.startDate)}
                    </p>
                  </div>
                </div>

                {/* EVENT SCHEDULE */}

                <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                    Schedule
                  </h3>

                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex justify-between gap-4">
                      <span className="text-zinc-500">Event starts</span>

                      <span className="text-right font-medium text-zinc-900 dark:text-white">
                        {formatDate(selectedEvent.startDate)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-4">
                      <span className="text-zinc-500">Event ends</span>

                      <span className="text-right font-medium text-zinc-900 dark:text-white">
                        {formatDate(selectedEvent.endDate)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-4">
                      <span className="text-zinc-500">Ticket sales start</span>

                      <span className="text-right font-medium text-zinc-900 dark:text-white">
                        {formatDate(selectedEvent.salesStart)}
                      </span>
                    </div>

                    <div className="flex justify-between gap-4">
                      <span className="text-zinc-500">Ticket sales end</span>

                      <span className="text-right font-medium text-zinc-900 dark:text-white">
                        {formatDate(selectedEvent.salesEnd)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* UPDATE EVENT STATUS */}

                <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                    Update Event Status
                  </h3>

                  <p className="mt-1 text-xs text-zinc-500">
                    Change the current status of this event.
                  </p>

                  <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <select
                      id="event-status"
                      name="event-status"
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

                      {isUpdatingStatus ? "Saving..." : "Save Status"}
                    </button>
                  </div>
                </div>

                {/* GENERATE TICKET INVENTORY */}

                <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-purple-100 p-3 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                      <Ticket size={20} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                        Ticket Inventory
                      </h3>

                      <p className="mt-1 text-xs leading-5 text-zinc-500">
                        Generate tickets based on this event's capacity. Your
                        backend currently allows inventory generation for draft
                        events.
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
                      <>
                        <RefreshCw size={16} className="animate-spin" />
                        Generating Inventory...
                      </>
                    ) : (
                      <>
                        <Ticket size={17} />
                        Generate Ticket Inventory
                      </>
                    )}
                  </button>

                  {selectedEvent.status !== "DRAFT" && (
                    <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                      Inventory generation is available only for draft events.
                    </p>
                  )}
                </div>

                {/* DETAIL FOOTER */}

                <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
                  <p className="text-xs text-zinc-400">Event ID</p>

                  <p className="mt-1 break-all font-mono text-xs text-zinc-500">
                    {selectedEvent.id}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
