import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createApiClient } from '@clubhub/api-client';

// ============================================================================
// LAYER 2: BEGINNING-TO-MIDDLE TESTS (INTEGRATION) - NEXT.JS WEB CLIENT PIPELINE
// ============================================================================

describe('Layer 2: Web Client & Server Action Integration', () => {

  // Prevents Next.js app from crashing with unhandled exceptions when backend API responds with 401 Unauthorized
  it('correctly handles 401 Unauthorized errors from the API layer without unhandled rejections', async () => {
    const mockUnauthorizedFetch = async (): Promise<Response> => {
      return new Response(JSON.stringify({ detail: 'Token has expired' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const client = createApiClient({
      baseUrl: 'http://localhost:8000/api/v1',
      fetch: mockUnauthorizedFetch as any,
    });

    const res = await client.GET('/me/calendar', {
      params: { query: { mode: 'my_schedule' } },
    });

    assert.strictEqual(res.response.status, 401);
    assert.ok(res.error, 'Error object should be populated');
    assert.strictEqual(((res as any).error as any).detail, 'Token has expired');
  });

  // Prevents Next.js Server Actions or components from swallowing 403 Forbidden errors when non-officers mutate events
  it('captures 403 Forbidden responses when an unauthorized officer action is attempted', async () => {
    const mockForbiddenFetch = async (): Promise<Response> => {
      return new Response(JSON.stringify({ detail: 'You must be an officer of the primary club to create events' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const client = createApiClient({
      baseUrl: 'http://localhost:8000/api/v1',
      fetch: mockForbiddenFetch as any,
    });

    const res = await client.POST('/events', {
      body: {
        title: 'Unauthorized Event',
        start_time: '2026-11-25T18:00:00Z',
        end_time: '2026-11-25T20:00:00Z',
        location_name: 'Main Stage',
        primary_club_id: '11111111-1111-1111-1111-111111111111',
      } as any,
    });

    assert.strictEqual(res.response.status, 403);
    assert.ok(res.error);
    assert.match(((res as any).error as any).detail, /officer/);
  });

});
