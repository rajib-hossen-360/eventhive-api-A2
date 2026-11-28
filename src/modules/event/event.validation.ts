import { z } from 'zod';

const isoDateString = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Valid date string is required');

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
  search: z.string().optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
