import { z } from 'zod';

const ISO_DATE_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,6})?)?(?:Z|([+-])(\d{2}):?(\d{2}))?)?$/;

const isValidIsoDateString = (value: string): boolean => {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const calendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day
  ) {
    return false;
  }

  if (match[4] !== undefined) {
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = match[6] !== undefined ? Number(match[6]) : 0;
    if (hour > 23 || minute > 59 || second > 59) {
      return false;
    }
  }

  if (match[8] !== undefined) {
    const tzHour = Number(match[8]);
    const tzMinute = Number(match[9]);
    if (tzHour > 23 || tzMinute > 59) {
      return false;
    }
  }

  return !Number.isNaN(Date.parse(value));
};

const isoDateString = z
  .string()
  .trim()
  .refine(
    isValidIsoDateString,
    'Valid ISO-8601 date string is required (e.g. 2026-12-10T10:00:00.000Z)'
  );

const priceSchema = z
  .number({ invalid_type_error: 'Price must be a number' })
  .min(0, 'Price must be 0 or greater')
  .refine(
    (val) => Number(val.toFixed(2)) === val,
    'Price must have at most 2 decimal places'
  );

export const createEventSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255),
  description: z.string().trim().min(1, 'Description is required'),
  category: z.string().trim().min(1, 'Category is required').max(100),
  date: isoDateString,
  location: z.string().trim().min(1, 'Location is required').max(255),
  total_seats: z
    .number({ invalid_type_error: 'total_seats must be a number' })
    .int('total_seats must be an integer')
    .positive('total_seats must be greater than 0'),
  price: priceSchema,
});

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(1, 'Title cannot be empty').max(255).optional(),
    description: z.string().trim().min(1, 'Description cannot be empty').optional(),
    category: z.string().trim().min(1, 'Category cannot be empty').max(100).optional(),
    date: isoDateString.optional(),
    location: z.string().trim().min(1, 'Location cannot be empty').max(255).optional(),
    total_seats: z
      .number({ invalid_type_error: 'total_seats must be a number' })
      .int('total_seats must be an integer')
      .positive('total_seats must be greater than 0')
      .optional(),
    price: priceSchema.optional(),
  })
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: 'At least one updatable field is required',
  });

export const listEventsQuerySchema = z.object({
  search: z
    .string({
      invalid_type_error:
        'search query parameter must be a single string value',
    })
    .optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
