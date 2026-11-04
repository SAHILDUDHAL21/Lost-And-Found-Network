// Strict account ownership helpers.
//
// The previous logic matched authors by *substring* on the display name:
//   target.includes(uName) || uName.includes(target)
// which let user "Ram" edit posts by "Ramu"/"Ramya" and flooded profiles with
// other people's items. Matching is now done by the actual account email, with
// exact full-name equality only as a fallback for legacy rows without an email.

function norm(value) {
  return (value || '').toString().toLowerCase().trim();
}

export function userIdentifier(user) {
  if (!user) return { email: '', name: '' };
  return { email: norm(user.email), name: norm(user.fullName || user.name || user.email) };
}

/**
 * True when `recordOwnerName`/`recordOwnerEmail` refers to the logged-in user.
 */
export function isRecordOwner(user, ownerName, ownerEmail) {
  if (!user) return false;
  const me = userIdentifier(user);

  const ownerEmailNorm = norm(ownerEmail);
  if (ownerEmailNorm && me.email) {
    return ownerEmailNorm === me.email;
  }

  // Legacy fallback: exact name match only (no substring matching!)
  const ownerNameNorm = norm(ownerName);
  return Boolean(ownerNameNorm) && ownerNameNorm === me.name;
}

/**
 * Owner identifier (name or email) of an item's author.
 */
export function itemOwnerIdentifier(item) {
  if (!item) return { name: '', email: '' };
  return { name: item.finderName || item.finderHandle || '', email: item.finderEmail || '' };
}

/**
 * SUPER_ADMIN flag from the server session (login / verify responses carry
 * `role`). The super admin may delete any post/claim/comment and approve any
 * claim — but the Scammer Wall has no removal affordance at all, so admins
 * can never exclude someone there.
 */
export function isSuperAdmin(user) {
  return Boolean(user) && norm(user.role) === 'super_admin';
}
