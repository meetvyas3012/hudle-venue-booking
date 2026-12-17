import { z } from 'zod';
import { HttpError } from './utils.js';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), 'Invalid date');

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:MM (24h)');
const id = z.coerce.number().int().positive();

export const schemas = {
  id,
  isoDate,
  venue: z.object({
    name: z.string().trim().min(2).max(120),
    sport: z.string().trim().min(2).max(60),
    location: z.string().trim().min(2).max(120),
    address: z.string().trim().max(255).optional().nullable().transform((v) => v || null),
    description: z.string().trim().max(2000).optional().nullable().transform((v) => v || null),
    pricePerSlot: z.coerce.number().min(0).max(1_000_000),
    imageUrl: z
      .string()
      .trim()
      .url()
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((v) => v || null),
    isActive: z.boolean().optional().default(true),
  }),
  slot: z
    .object({ startTime: time, endTime: time, isActive: z.boolean().optional() })
    .refine((s) => s.endTime > s.startTime, { message: 'End time must be after start time', path: ['endTime'] }),
  slotBulk: z
    .object({ from: time, to: time, durationMinutes: z.coerce.number().int().min(15).max(240) })
    .refine((s) => s.to > s.from, { message: '"to" must be after "from"', path: ['to'] }),
  slotUpdate: z.object({ startTime: time.optional(), endTime: time.optional(), isActive: z.boolean().optional() }),
  booking: z.object({
    venueId: id,
    slotId: id,
    date: isoDate,
    name: z.string().trim().min(2, 'Name is too short').max(120),
    email: z.string().trim().toLowerCase().email('Enter a valid email'),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-]{7,20}$/, 'Enter a valid phone number'),
  }),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
};

/** Parse with a zod schema or throw a 400 with field errors. */
export function parse(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    const fields = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || '_';
      fields[key] ??= issue.message;
    }
    throw new HttpError(400, 'Validation failed', fields);
  }
  return result.data;
}
