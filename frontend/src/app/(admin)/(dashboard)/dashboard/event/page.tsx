import { X } from "lucide-react";
import { z } from "zod";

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
// EVENT CREATE SCHEMA
// ======================================================

export const eventCreateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Title must contain at least 3 characters.")
      .max(200, "Title cannot exceed 200 characters."),

    description: z
      .string()
      .trim()
      .max(10000, "Description cannot exceed 10000 characters.")
      .default(""),

    location: z
      .string()
      .trim()
      .max(255, "Location cannot exceed 255 characters.")
      .default(""),

    ticketPrice: z.coerce
      .number()
      .finite("Enter a valid ticket price.")
      .positive("Ticket price must be greater than zero.")
      .max(9999999999.99, "Ticket price is too large.")
      .refine(
        (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8,
        "Ticket price can have at most 2 decimal places.",
      ),

    currency: z.literal("ETB").default("ETB"),

    capacity: z.coerce
      .number()
      .int("Capacity must be a whole number.")
      .positive("Capacity must be greater than zero.")
      .max(2147483647, "Capacity is too large."),

    startDate: z
      .string()
      .datetime({ offset: true, message: "Invalid event start date." }),

    endDate: z
      .string()
      .datetime({ offset: true, message: "Invalid event end date." }),

    salesStart: z
      .string()
      .datetime({ offset: true, message: "Invalid sales start date." }),

    salesEnd: z
      .string()
      .datetime({ offset: true, message: "Invalid sales end date." }),

    status: z.enum(EVENT_STATUSES).default("DRAFT"),
  })

  // ====================================================
  // DATE VALIDATION
  // ====================================================

  .superRefine((data, ctx) => {
    const startDate = Date.parse(data.startDate);
    const endDate = Date.parse(data.endDate);
    const salesStart = Date.parse(data.salesStart);
    const salesEnd = Date.parse(data.salesEnd);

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
        message: "Ticket sales must end no later than event start.",
      });
    }
  });

// ======================================================
// EVENT FORM TYPES
// ======================================================

type EventCreateData = z.infer<typeof eventCreateSchema>;

// ======================================================
// EVENT RESPONSE
// ======================================================

export interface Event {
  id: string;

  title: string;
  description: string;
  location: string;

  // DRF DecimalField returns a string by default.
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

// ======================================================
// EVENT CREATE REQUEST
// ======================================================

interface EventCreateRequest {
  title: string;
  description?: string;
  location?: string;

  ticketPrice: number;
  currency?: "ETB";
  capacity: number;

  startDate: string;
  endDate: string;

  salesStart: string;
  salesEnd: string;

  status?: EventStatus;
}

// ======================================================
// EVENT UPDATE REQUEST
// PATCH: All fields are optional.
// ======================================================

type EventUpdateRequest = Partial<EventCreateRequest>;

// ======================================================
// PAGINATION
// ======================================================

interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

// ======================================================
// EVENT MANAGEMENT RESPONSE
// ======================================================

type EventManagementResponse = PaginatedResponse<Event>;

export default function EventPage() {
  // ==========================================
  // STYLES
  // ==========================================
  const inputClass =
    "w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#A56BB8] focus:ring-2 focus:ring-[#A56BB8]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:placeholder:text-zinc-500";

  const buttonClass =
    "inline-flex items-center justify-center gap-2 rounded-xl border border-[#A56BB8] bg-[#A56BB8] px-4 py-3 text-sm font-bold text-white transition hover:border-[#89539F] hover:bg-[#89539F] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";

  const formClass =
    "w-full max-w-sm space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#141416] sm:p-8";
  const formHeWrapperClass =
    "flex flex-col items-center gap-3 border-b border-zinc-200 pb-5 dark:border-zinc-800";

  const formheadClass = "text-xl font-black text-[#0B0B0C] dark:text-white";

  const descriptionClass = "mt-1 text-xs text-zinc-500 dark:text-zinc-400";

  const labelClass =
    "mb-2 block text-sm font-semibold text-zinc-800 dark:text-zinc-200";
  const errorClass = "mt-2 text-sm text-red-600 dark:text-red-400";

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
            Event and Ticket Management
          </h1>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Monitor Event, event activity, and ticket progress.
          </p>
        </div>
        <button
          type="button"
          // onClick={handleNewEvent}
          // disabled={isLoading || isRefreshing}
          className={buttonClass}
        >
          Add Event
        </button>
      </section>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center text-[#0B0B0C] dark:bg-[#0B0B0C]/50 p-4 dark:text-white"
        // "flex min-h-screen w-full flex-col bg-white text-[#0B0B0C] dark:bg-[#0B0B0C] ";
        role="presentation"
      >
        <div>
          <div className="flex min-h-screen w-full flex-col bg-white text-[#0B0B0C] dark:bg-[#0B0B0C] dark:text-white">
            <main className="flex w-full flex-1 flex-col items-center justify-center px-4 py-5">
              <form
                // onSubmit={handleSubmit}
                noValidate
                className={formClass}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-zinc-500 dark:text-white">
                      Add Event
                    </h2>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      Create New Event
                    </p>
                  </div>
                  <button
                    type="button"
                    // onClick={}
                    aria-label="Close the ADD event"
                    className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <X size={20} />
                  </button>
                </div>
                <div>
                  <label htmlFor="title" className={labelClass}>
                    Username
                  </label>
                  <input
                    id="title"
                    name="title"
                    type="text"
                    autoComplete="title"
                    placeholder="Enter title"
                    // value={title}
                    required
                    // aria-invalid={!!error.title}
                    // aria-describedby={error.title ? "title-error" : undefined}
                    // onChange={(e) => {
                    //   setTitle(e.target.value);
                    //   setError((prev) => ({
                    //     ...prev,
                    //     username: undefined,
                    //   }));
                    // }}
                    className={inputClass}
                  />
                  {/* {error.title && (
                    <p id="username-error" className={errorClass}>
                      {error.title}
                    </p>
                  )} */}
                </div>
              </form>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}
