export type MembershipRole = 'follower' | 'member' | 'officer' | 'owner';
export type HostRole = 'primary' | 'co_host';
export type HostStatus = 'pending' | 'accepted' | 'declined';

export interface EventHostContext {
  role: HostRole;
  status: HostStatus;
  can_edit: boolean;
}

/**
 * Checks if a membership role confers officer privileges (officer or owner)
 */
export function isClubOfficer(role: MembershipRole | null | undefined): boolean {
  return role === 'officer' || role === 'owner';
}

/**
 * Checks if a membership role confers owner privileges
 */
export function isClubOwner(role: MembershipRole | null | undefined): boolean {
  return role === 'owner';
}

/**
 * Checks if a host can edit event fields:
 * - Primary hosts can always edit
 * - Co-hosts can only edit if their invitation was accepted and can_edit is true
 */
export function canEditEvent(host: EventHostContext | null | undefined): boolean {
  if (!host) return false;
  if (host.role === 'primary') return true;
  return host.role === 'co_host' && host.status === 'accepted' && host.can_edit === true;
}

/**
 * Only the primary host may cancel or delete an event. Co-hosts cannot.
 */
export function canCancelEvent(host: EventHostContext | null | undefined): boolean {
  if (!host) return false;
  return host.role === 'primary';
}

/**
 * Both primary host and accepted co-hosts may view RSVPs, project check-in QR,
 * and dispatch day-of updates.
 */
export function canManageDayOfOperations(host: EventHostContext | null | undefined): boolean {
  if (!host) return false;
  if (host.role === 'primary') return true;
  return host.role === 'co_host' && host.status === 'accepted';
}
