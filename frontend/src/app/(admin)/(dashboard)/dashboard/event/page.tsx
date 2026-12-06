"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { X, Plus, CalendarDays, MapPin, Users, RefreshCw } from "lucide-react";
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

// Input values are strings because HTML inputs return strings.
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
// EVENT API TYPES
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
// DATE CONVERSION
// ======================================================

// datetime-local returns local time without a timezone.
// Convert it to an ISO timestamp before sending it to Django.

function toISODateTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Please enter a valid date and time.");
  }

  return date.toISOString();
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-ET", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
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
// MAIN EVENT PAGE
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

  // ----------------------------------------------------
  // STYLES
  // ----------------------------------------------------

  const inputClass =
    "w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#A56BB8] focus:ring-2 focus:ring-[#A56BB8]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:placeholder:text-zinc-500";

  const buttonClass =
    "inline-flex items-center justify-center gap-2 rounded-xl border border-[#A56BB8] bg-[#A56BB8] px-4 py-3 text-sm font-bold text-white transition hover:border-[#89539F] hover:bg-[#89539F] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";

  const secondaryButtonClass =
    "inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800";

  const labelClass =
    "mb-2 block text-sm font-semibold text-zinc-800 dark:text-zinc-200";

  const errorClass = "mt-1 text-xs text-red-600 dark:text-red-400";

  // ----------------------------------------------------
  // LOAD EVENTS
  // ----------------------------------------------------

  const loadEvents = useCallback(async () => {
    try {
      setIsRefreshing(true);

      const response = await api.get<EventManagementResponse>(
        "/events/manage/events/",
      );

      setEvents(response.data.results ?? []);
    } catch (error) {
      console.error("Load Events Error:", error);

      toast.error("Unable to load events.");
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
  // OPEN MODAL
  // ----------------------------------------------------

  const handleNewEvent = () => {
    resetForm();
    setIsModalOpen(true);
  };

  // ----------------------------------------------------
  // CLOSE MODAL
  // ----------------------------------------------------

  const handleCloseModal = () => {
    if (isSubmitting) return;

    setIsModalOpen(false);
    resetForm();
  };

  // ----------------------------------------------------
  // CREATE EVENT
  // ----------------------------------------------------

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Validate form data.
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
      // Convert local datetime values to ISO timestamps.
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

      // Initialize CSRF before the authenticated POST request.
      await initializeCsrf();

      // Create event.
      await api.post("/events/manage/events/", eventCreateData);

      toast.success("Event created successfully.");

      setIsModalOpen(false);
      resetForm();

      // Refresh the event list.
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
            Event and Ticket Management
          </h1>

          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Manage events, monitor event activity, and organize ticket
            inventory.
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
                  <th className="px-5 py-4">Event</th>
                  <th className="px-5 py-4">Location</th>
                  <th className="px-5 py-4">Price</th>
                  <th className="px-5 py-4">Capacity</th>
                  <th className="px-5 py-4">Event Date</th>
                  <th className="px-5 py-4">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {events.map((event) => (
                  <tr
                    key={event.id}
                    className="transition hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                  >
                    <td className="px-5 py-4">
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

                    <td className="px-5 py-4 font-medium text-zinc-900 dark:text-white">
                      {event.ticketPrice} {event.currency}
                    </td>

                    <td className="px-5 py-4">
                      <span className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
                        <Users size={15} />
                        {event.capacity}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-zinc-600 dark:text-zinc-300">
                      {formatDate(event.startDate)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                          event.status === "PUBLISHED"
                            ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                            : event.status === "CANCELLED"
                              ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                              : event.status === "COMPLETED"
                                ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                                : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                        }`}
                      >
                        {event.status}
                      </span>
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
    </div>
  );
}
