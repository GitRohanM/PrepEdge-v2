import { User } from '../models';
import { normalizeEmail } from '../api';

/**
 * Returns an address that the provider confirms belongs to this person, or ''.
 * An unconfirmed address must never open or join an account.
 */
export async function verifiedSocialEmail({ user, account, profile }) {
  if (account?.provider === 'google') {
    return profile?.email_verified === true ? normalizeEmail(profile.email) : '';
  }
  if (account?.provider !== 'github' || !account.access_token) return '';

  // The GitHub profile does not say whether its email is verified. This list does.
  const response = await fetch('https://api.github.com/user/emails', {
    headers: { Authorization: `Bearer ${account.access_token}`, 'User-Agent': 'PrepEdge-NextAuth' },
  });
  if (!response.ok) return '';
  const list = await response.json();
  const verified = Array.isArray(list) ? list.filter(item => item.verified === true) : [];
  const chosen = verified.find(item => normalizeEmail(item.email) === normalizeEmail(user?.email))
    || verified.find(item => item.primary) || verified[0];
  return normalizeEmail(chosen?.email);
}

/**
 * Finds or creates the account for a completed Google or GitHub sign-in.
 * The provider's own ID is checked first because it never changes.
 */
export async function findOrCreateSocialUser({ user, account, profile }) {
  const provider = account?.provider;
  const providerId = String(account?.providerAccountId || '');
  if (!provider || !providerId) return null;

  const known = await User.findOne({ provider, providerId });
  if (known) return known;

  const email = await verifiedSocialEmail({ user, account, profile });
  if (!email) return null;

  const existing = await User.findOne({ email });
  if (existing) {
    if (!existing.isVerified) {
      // Whoever registered this address never proved they own it. Keep nothing
      // that could still let them in.
      await User.updateOne({ _id: existing._id, isVerified: { $ne: true } }, {
        $set: { isVerified: true },
        $unset: {
          password: 1, verificationToken: 1, verificationExpires: 1,
          resetPasswordToken: 1, resetPasswordExpires: 1,
        },
      });
    }
    return existing;
  }

  // No password is stored. The owner can add one with "Forgot password".
  return User.create({
    name: user?.name || profile?.login || 'User',
    email,
    accountType: 'student',
    isVerified: true,
    isActive: true,
    provider,
    providerId,
    github: provider === 'github' && profile?.login ? `https://github.com/${profile.login}` : '',
  });
}

/** Earlier releases gave social accounts a generated password. It is no longer accepted. */
export function isRetiredSocialPassword(user, password) {
  return Boolean(user?.providerId) && password === `oauth_${user.provider}_${user.providerId}`;
}
