const { z } = require('zod');

const MAX_TRIP_DAYS = 14;
const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const tripIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, { error: 'Invalid trip ID format' }),
});

const dateSchema = z.union([z.string(), z.date()]).transform((val, ctx) => {
  if (typeof val === 'string' && !val.trim()) {
    ctx.addIssue({ code: 'custom', message: 'Date is required' });
    return z.NEVER;
  }
  const parsed = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(parsed.getTime())) {
    ctx.addIssue({ code: 'custom', message: 'Invalid date format' });
    return z.NEVER;
  }
  return parsed;
});

const activitySchema = z.object({
  timeSlot: z.string().trim().max(40).optional().default(''),
  title: z.string({ error: 'Activity title is required' }).trim().min(1, { error: 'Activity title is required' }).max(160),
  location: z.string().trim().max(160).optional().default(''),
  mode: z.enum(['rail', 'road', 'walk', 'transit', 'other']).optional().default('other'),
  estimatedCostINR: z.coerce.number({ error: 'Estimated cost must be a number' }).finite().min(0, { error: 'Estimated cost cannot be negative' }).optional().default(0),
  notes: z.string().trim().max(500).optional().default(''),
});

const daySchema = z.object({
  dayNumber: z.coerce.number().int().min(1, { error: 'Day number must be at least 1' }),
  summary: z.string().trim().max(300).optional().default(''),
  activities: z.array(activitySchema).max(20).optional().default([]),
});

const tagsBaseSchema = z
  .array(z.string().trim().max(40))
  .max(10, { error: 'At most 10 tags are allowed' })
  .transform((tags) => [...new Set(tags.map((t) => t.toLowerCase()).filter(Boolean))]);

const daysBaseSchema = z
  .array(daySchema)
  .max(MAX_TRIP_DAYS, { error: `Trip can contain at most ${MAX_TRIP_DAYS} days` });

function getTripDaysCount(startDate, endDate) {
  const startUtc = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate());
  const endUtc = Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate());
  return Math.floor((endUtc - startUtc) / 86400000) + 1;
}

const createTripSchema = z
  .object({
    title: z.string({ error: 'Title is required' }).trim().min(2, { error: 'Title must be at least 2 characters' }).max(120),
    destination: z.string({ error: 'Destination is required' }).trim().min(2, { error: 'Destination must be at least 2 characters' }).max(120),
    startDate: dateSchema,
    endDate: dateSchema,
    budgetINR: z.coerce.number({ error: 'Budget is required' }).finite().min(0, { error: 'Budget cannot be negative' }),
    tags: tagsBaseSchema.default([]),
    days: daysBaseSchema.default([]),
  })
  .refine((data) => data.endDate >= data.startDate, {
    path: ['endDate'],
    error: 'End date must be on or after start date',
  });

const generateTripSchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),
    destination: z.string({ error: 'Destination is required' }).trim().min(2, { error: 'Destination must be at least 2 characters' }).max(120),
    startDate: dateSchema,
    endDate: dateSchema,
    budgetINR: z.coerce.number({ error: 'Budget is required' }).finite().min(0, { error: 'Budget cannot be negative' }),
    tags: tagsBaseSchema.default([]),
  })
  .refine((data) => data.endDate >= data.startDate, {
    path: ['endDate'],
    error: 'End date must be on or after start date',
  })
  .refine((data) => getTripDaysCount(data.startDate, data.endDate) <= MAX_TRIP_DAYS, {
    path: ['endDate'],
    error: `AI itinerary generation supports up to ${MAX_TRIP_DAYS} days per trip`,
  });

const updateTripSchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),
    destination: z.string().trim().min(2).max(120).optional(),
    startDate: dateSchema.optional(),
    endDate: dateSchema.optional(),
    budgetINR: z.coerce.number().finite().min(0).optional(),
    tags: tagsBaseSchema.optional(),
    days: daysBaseSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    error: 'Provide at least one field to update',
  })
  .refine(
    (data) => !(data.startDate && data.endDate) || data.endDate >= data.startDate,
    {
      path: ['endDate'],
      error: 'End date must be on or after start date',
    }
  );

const tripQuerySchema = z.object({
  tag: z.string().trim().max(40).optional(),
  search: z.string().trim().max(100).optional(),
});

// Strict gate for Gemini JSON output
const aiItinerarySchema = z.object({
  days: z.array(daySchema).min(1, { error: 'Itinerary must contain at least one day' }).max(MAX_TRIP_DAYS),
});

module.exports = {
  MAX_TRIP_DAYS,
  tripIdParamSchema,
  createTripSchema,
  generateTripSchema,
  updateTripSchema,
  tripQuerySchema,
  aiItinerarySchema,
  getTripDaysCount,
};