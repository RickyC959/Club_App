import { z } from 'zod';
import { MAX_ANNOUNCEMENT_LENGTH } from '../constants';

export const PerkEnum = z.enum(['free_food', 'beginner_friendly', 'limited_spots']);

export const EventStatusEnum = z.enum(['draft', 'published', 'canceled']);
export const EventVisibilityEnum = z.enum(['hub_only', 'public']);
export const RsvpStatusEnum = z.enum(['going', 'interested', 'waitlisted', 'none']);

export const BaseEventSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().default(''),
  start_time: z.string().datetime({ message: 'Invalid start time ISO format' }),
  end_time: z.string().datetime({ message: 'Invalid end time ISO format' }),
  location_name: z.string().min(1, 'Location name is required'),
  location_address: z.string().default(''),
  flyer_image_url: z.string().url().nullable().optional(),
  perks: z.array(PerkEnum).default([]),
  status: EventStatusEnum.default('draft'),
  visibility: EventVisibilityEnum.default('hub_only'),
  max_capacity: z.number().int().positive().nullable().optional(),
  primary_club_id: z.string().uuid(),
  co_host_club_ids: z.array(z.string().uuid()).default([]),
});

export const CreateEventSchema = BaseEventSchema.refine(
  (data) => new Date(data.end_time) > new Date(data.start_time),
  { message: 'End time must be after start time', path: ['end_time'] }
);

export type CreateEventInput = z.infer<typeof CreateEventSchema>;

export const BulkRecurringEventSchema = BaseEventSchema.extend({
  frequency: z.literal('weekly').default('weekly'),
  occurrences_count: z.number().int().min(2).max(26).default(4),
  excluded_dates: z.array(z.string()).default([]), // YYYY-MM-DD format
}).refine(
  (data) => new Date(data.end_time) > new Date(data.start_time),
  { message: 'End time must be after start time', path: ['end_time'] }
);

export type BulkRecurringEventInput = z.infer<typeof BulkRecurringEventSchema>;

export const FlyerParseResultSchema = z.object({
  title: z.string().default(''),
  description: z.string().default(''),
  start_time_iso: z.string().nullable().default(null),
  end_time_iso: z.string().nullable().default(null),
  location_raw: z.string().nullable().default(null),
  matched_building: z.string().nullable().default(null),
  perks: z.array(PerkEnum).default([]),
  suggested_cohost_names: z.array(z.string()).default([]),
  suggested_cohosts: z.array(
    z.object({
      id: z.string().uuid(),
      name: z.string(),
      avatar_url: z.string().nullable().optional(),
    })
  ).default([]),
  low_confidence_fields: z.array(z.string()).default([]),
});

export type FlyerParseResult = z.infer<typeof FlyerParseResultSchema>;

export const UpdateEventStateSchema = z.object({
  rsvp_status: RsvpStatusEnum.optional(),
  is_hidden: z.boolean().optional(),
});

export type UpdateEventStateInput = z.infer<typeof UpdateEventStateSchema>;

export const CreateAnnouncementSchema = z.object({
  message: z.string().min(1).max(MAX_ANNOUNCEMENT_LENGTH),
});

export type CreateAnnouncementInput = z.infer<typeof CreateAnnouncementSchema>;
