# ClubHub AI Agent Engineering Rules

You are building **ClubHub**, a monorepo containing a Django + Django Ninja backend (`apps/api`), an Expo React Native mobile app (`apps/mobile`), a Next.js App Router web app (`apps/web`), and shared TypeScript packages (`packages/shared`, `packages/api-client`).

## Non-Negotiable Architecture Rules
1. **User & Hub Abstraction:** Never hardcode "University" as a top-level model. Always use `Hub` with `type: 'university' | 'city'`. All user data connects to `User`, not to a school.
2. **Many-to-Many Event Hosting:** Never add a `club_id` foreign key directly to `Event`. Always use the `EventHost` join table (`role: 'primary' | 'co_host'`, `status: 'pending' | 'accepted' | 'declined'`).
3. **Permission Enforcement:**
   - Only `EventHost` rows with `role == 'primary'` may cancel/delete an event.
   - Accepted `co_host` officers may view RSVPs, show the QR check-in code, and send day-of announcements, but may only edit core event fields if `EventHost.can_edit == True`.
   - Never expose unaccepted (`pending`/`declined`) collab events on the invited club's public profile or followers' calendars.
4. **Calendar & Notification Deduplication:**
   - `GET /me/calendar` must deduplicate events by `Event.id` across all accepted `EventHost` records.
   - Day-of `EventAnnouncement` notifications must only target users with `EventState.rsvp_status` in `['going', 'interested']` and must deduplicate by `(user_id, event_id)`.
5. **AI Flyer Parser Guardrails:**
   - Never auto-publish parsed flyers. Always return structured JSON with `low_confidence_fields[]`.
   - Default missing `end_time_iso` to `start_time_iso + 1 hour` and flag it in `low_confidence_fields`.
6. **Monorepo & Typing Rules:**
   - Use **Just-in-Time internal packages**: `packages/shared` and `packages/api-client` export directly from `./src/index.ts`.
   - `packages/shared` must contain ZERO `react`, `react-dom`, or `react-native` imports.
   - All API types come from `packages/api-client/src/schema.d.ts` generated via `openapi-typescript`. Never duplicate DTO interfaces manually in frontend apps.
   - Configure `apps/mobile/metro.config.js` to watch the monorepo root and resolve root `node_modules`.
   - Configure `apps/web/next.config.ts` with `transpilePackages: ["@clubhub/shared", "@clubhub/api-client"]`.
