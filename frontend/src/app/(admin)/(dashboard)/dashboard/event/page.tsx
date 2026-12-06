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
