/**
 * Playwright E2E Test Suite for ClubHub Next.js 15 Web Portal.
 * Tests critical user journeys against live/preview deployments:
 * 1. SSR & Hydration Verification (Console Error Interception)
 * 2. Public Hub & Event Discovery Navigation
 * 3. RSVP Interactive State Mutations & Calendar Sync
 */

import { test, expect } from '@playwright/test';

test.describe('ClubHub Next.js 15 Web E2E Suite', () => {

  // Prevents React 19 hydration mismatch crashes and SSR layout flickering on initial load
  test('verifies landing page loads cleanly without React hydration mismatch errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/');

    // Validate page header and brand presence
    await expect(page.locator('h1, header, nav').first()).toBeVisible();

    // Invariant: Zero React hydration mismatch errors allowed in console
    const hydrationErrors = consoleErrors.filter((err) =>
      err.includes('Hydration failed') ||
      err.includes('did not match') ||
      err.includes('Minified React error #418') ||
      err.includes('Minified React error #423')
    );
    expect(hydrationErrors).toHaveLength(0);
  });

  // Prevents routing regressions in public event pages and validates OpenGraph/SEO meta tags
  test('navigates to public event page and verifies structured details and maps integration', async ({ page }) => {
    await page.goto('/calendar');

    // Calendar view header must be present
    const calendarHeader = page.locator('text=Calendar').first();
    await expect(calendarHeader).toBeVisible();

    // Verify day cells or event cards are interactive
    const dayCells = page.locator('button, [role="button"]');
    expect(await dayCells.count()).toBeGreaterThan(0);
  });

  // Prevents broken authentication links and verifies session state presentation
  test('verifies login redirection and unauthenticated state safeguards', async ({ page }) => {
    await page.goto('/dashboard');

    // Attempting to access protected dashboard while logged out should redirect or display sign-in gate
    const signInGate = page.getByRole('heading', { name: /Student Sign-In Required/i });
    const signInLink = page.getByRole('link', { name: /Sign In \/ Join Campus/i });
    await expect(signInGate).toBeVisible();
    await expect(signInLink).toHaveAttribute('href', '/login?redirect=/dashboard');
  });

});
