import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CreateEventSchema,
  BulkRecurringEventSchema,
  CreateAnnouncementSchema,
  FlyerParseResultSchema,
} from '../src/schemas/event.ts';

describe('Shared Event Zod Schemas', () => {
  const validEventPayload = {
    title: 'Hackathon Info Session',
    description: 'Learn about the upcoming annual hackathon.',
    start_time: '2026-10-15T18:00:00Z',
    end_time: '2026-10-15T20:00:00Z',
    location_name: 'GSU Ballroom',
    location_address: '775 Commonwealth Ave',
    perks: ['free_food', 'beginner_friendly'],
    primary_club_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    co_host_club_ids: [],
  };

  describe('CreateEventSchema', () => {
    it('validates a correct event payload successfully', () => {
      const parsed = CreateEventSchema.parse(validEventPayload);
      assert.equal(parsed.title, 'Hackathon Info Session');
      assert.equal(parsed.status, 'draft');
      assert.equal(parsed.visibility, 'hub_only');
      assert.deepEqual(parsed.perks, ['free_food', 'beginner_friendly']);
    });

    it('rejects when end_time is not after start_time', () => {
      assert.throws(
        () =>
          CreateEventSchema.parse({
            ...validEventPayload,
            start_time: '2026-10-15T20:00:00Z',
            end_time: '2026-10-15T18:00:00Z',
          }),
        (err: any) => {
          return err.errors.some((e: any) =>
            e.message.includes('End time must be after start time')
          );
        }
      );
    });

    it('rejects when required title or location_name is missing', () => {
      assert.throws(() =>
        CreateEventSchema.parse({
          ...validEventPayload,
          title: '',
        })
      );
      assert.throws(() =>
        CreateEventSchema.parse({
          ...validEventPayload,
          location_name: '',
        })
      );
    });

    it('rejects unrecognized perk enums', () => {
      assert.throws(() =>
        CreateEventSchema.parse({
          ...validEventPayload,
          perks: ['invalid_perk'],
        })
      );
    });
  });

  describe('BulkRecurringEventSchema', () => {
    it('validates recurring weekly series definition with excluded dates', () => {
      const parsed = BulkRecurringEventSchema.parse({
        ...validEventPayload,
        occurrences_count: 6,
        excluded_dates: ['2026-10-22'],
      });
      assert.equal(parsed.occurrences_count, 6);
      assert.equal(parsed.frequency, 'weekly');
      assert.deepEqual(parsed.excluded_dates, ['2026-10-22']);
    });

    it('rejects out of bounds occurrence counts (min 2, max 26)', () => {
      assert.throws(() =>
        BulkRecurringEventSchema.parse({
          ...validEventPayload,
          occurrences_count: 1, // too small
        })
      );
      assert.throws(() =>
        BulkRecurringEventSchema.parse({
          ...validEventPayload,
          occurrences_count: 30, // too large
        })
      );
    });
  });

  describe('CreateAnnouncementSchema', () => {
    it('accepts announcement within character bounds (1 to 280)', () => {
      const parsed = CreateAnnouncementSchema.parse({
        message: 'Room changed to GSU 201 due to overflow! See you there.',
      });
      assert.equal(
        parsed.message,
        'Room changed to GSU 201 due to overflow! See you there.'
      );
    });

    it('rejects empty or over-limit announcements', () => {
      assert.throws(() => CreateAnnouncementSchema.parse({ message: '' }));
      assert.throws(() =>
        CreateAnnouncementSchema.parse({ message: 'x'.repeat(281) })
      );
    });
  });

  describe('FlyerParseResultSchema', () => {
    it('applies sensible defaults to partial OCR AI flyer extraction', () => {
      const parsed = FlyerParseResultSchema.parse({
        title: 'Boba Social',
      });
      assert.equal(parsed.title, 'Boba Social');
      assert.equal(parsed.description, '');
      assert.equal(parsed.start_time_iso, null);
      assert.deepEqual(parsed.suggested_cohosts, []);
      assert.deepEqual(parsed.perks, []);
    });
  });
});
