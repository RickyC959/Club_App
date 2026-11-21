import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isClubOfficer,
  isClubOwner,
  canEditEvent,
  canCancelEvent,
  canManageDayOfOperations,
} from '../src/permissions.ts';
import type { EventHostContext } from '../src/permissions.ts';

describe('Club and Event Permission Logic', () => {
  describe('isClubOfficer', () => {
    it('grants officer privileges to owner and officer', () => {
      assert.equal(isClubOfficer('owner'), true);
      assert.equal(isClubOfficer('officer'), true);
    });

    it('denies officer privileges to members, followers, and null/undefined', () => {
      assert.equal(isClubOfficer('member'), false);
      assert.equal(isClubOfficer('follower'), false);
      assert.equal(isClubOfficer(null), false);
      assert.equal(isClubOfficer(undefined), false);
    });
  });

  describe('isClubOwner', () => {
    it('grants owner privileges only to owner', () => {
      assert.equal(isClubOwner('owner'), true);
      assert.equal(isClubOwner('officer'), false);
      assert.equal(isClubOwner('member'), false);
      assert.equal(isClubOwner(null), false);
    });
  });

  describe('canEditEvent', () => {
    it('allows primary host to edit regardless of can_edit flag', () => {
      const primary: EventHostContext = {
        role: 'primary',
        status: 'accepted',
        can_edit: false,
      };
      assert.equal(canEditEvent(primary), true);
    });

    it('allows accepted co-host with can_edit=true', () => {
      const coHost: EventHostContext = {
        role: 'co_host',
        status: 'accepted',
        can_edit: true,
      };
      assert.equal(canEditEvent(coHost), true);
    });

    it('denies accepted co-host with can_edit=false', () => {
      const coHost: EventHostContext = {
        role: 'co_host',
        status: 'accepted',
        can_edit: false,
      };
      assert.equal(canEditEvent(coHost), false);
    });

    it('denies pending or declined co-hosts even with can_edit=true', () => {
      const pending: EventHostContext = {
        role: 'co_host',
        status: 'pending',
        can_edit: true,
      };
      const declined: EventHostContext = {
        role: 'co_host',
        status: 'declined',
        can_edit: true,
      };
      assert.equal(canEditEvent(pending), false);
      assert.equal(canEditEvent(declined), false);
    });

    it('denies null or undefined context', () => {
      assert.equal(canEditEvent(null), false);
      assert.equal(canEditEvent(undefined), false);
    });
  });

  describe('canCancelEvent', () => {
    it('allows primary host to cancel event', () => {
      const primary: EventHostContext = {
        role: 'primary',
        status: 'accepted',
        can_edit: true,
      };
      assert.equal(canCancelEvent(primary), true);
    });

    it('denies co-hosts from canceling even if accepted with edit permissions', () => {
      const coHost: EventHostContext = {
        role: 'co_host',
        status: 'accepted',
        can_edit: true,
      };
      assert.equal(canCancelEvent(coHost), false);
    });

    it('denies null or undefined host context', () => {
      assert.equal(canCancelEvent(null), false);
    });
  });

  describe('canManageDayOfOperations', () => {
    it('allows primary host to manage day-of operations', () => {
      const primary: EventHostContext = {
        role: 'primary',
        status: 'accepted',
        can_edit: false,
      };
      assert.equal(canManageDayOfOperations(primary), true);
    });

    it('allows accepted co-hosts to manage day-of operations', () => {
      const coHost: EventHostContext = {
        role: 'co_host',
        status: 'accepted',
        can_edit: false, // can_edit not required for day-of operations
      };
      assert.equal(canManageDayOfOperations(coHost), true);
    });

    it('denies pending and declined co-hosts', () => {
      assert.equal(
        canManageDayOfOperations({ role: 'co_host', status: 'pending', can_edit: true }),
        false
      );
      assert.equal(
        canManageDayOfOperations({ role: 'co_host', status: 'declined', can_edit: true }),
        false
      );
    });
  });
});
