import type { ConvexAuthConfig } from '@convex-dev/auth/server';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FALLBACK_NAME = 'Explorador Evo';

type AuthFlowType = 'oauth' | 'credentials' | 'email' | 'phone' | 'verification';

export type AuthUserInput = {
  existingUserId: Id<'users'> | null;
  type: AuthFlowType;
  providerId: string;
  profile: Record<string, unknown> & {
    email?: string;
    emailVerified?: boolean;
  };
};

function normalizedEmail(value: unknown) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && emailPattern.test(email) ? email : null;
}

function verifiedEmail(profile: AuthUserInput['profile']) {
  return profile.emailVerified === true ? normalizedEmail(profile.email) : null;
}

function displayName(value: unknown) {
  if (typeof value !== 'string') return null;
  const name = value.trim().replace(/\s+/g, ' ').slice(0, 80);
  return name.length >= 2 ? name : null;
}

function safeImage(value: unknown) {
  if (typeof value !== 'string' || value.length > 2_048) return null;
  try {
    const image = new URL(value);
    return image.protocol === 'https:' ? image.toString() : null;
  } catch {
    return null;
  }
}

async function activeVerifiedEmailMatches(ctx: MutationCtx, email: string) {
  return ctx.db
    .query('users')
    .withIndex('email', (query) => query.eq('email', email))
    .filter((query) =>
      query.and(
        query.neq(query.field('emailVerificationTime'), undefined),
        query.eq(query.field('deletedAt'), undefined),
      ),
    )
    .take(2);
}

async function updateExistingAppleUser(
  ctx: MutationCtx,
  user: Doc<'users'>,
  profile: AuthUserInput['profile'],
  now: number,
) {
  const email = verifiedEmail(profile);
  if (!email) throw new Error('Apple did not return a verified email.');

  const patch: Partial<Doc<'users'>> = {
    emailVerificationTime: user.emailVerificationTime ?? now,
    updatedAt: now,
  };
  const name = displayName(profile.name);
  const image = safeImage(profile.image);
  if (user.name === FALLBACK_NAME && name) patch.name = name;
  if (!user.image && image) patch.image = image;
  await ctx.db.patch(user._id, patch);
}

/**
 * Maintains Evo's required user fields while linking only provider-verified
 * email identities. Convex Auth remains responsible for authAccounts and sessions.
 */
export async function upsertAuthUser(ctx: MutationCtx, input: AuthUserInput) {
  const now = Date.now();

  if (input.existingUserId) {
    const existing = await ctx.db.get(input.existingUserId);
    if (!existing || existing.deletedAt) throw new Error('Account is unavailable.');

    if (input.type === 'oauth') {
      if (input.providerId !== 'apple') throw new Error('Unsupported OAuth provider.');
      await updateExistingAppleUser(ctx, existing, input.profile, now);
    } else if (input.type === 'verification') {
      const email = verifiedEmail(input.profile);
      if (!email) throw new Error('Email verification is invalid.');
      await ctx.db.patch(existing._id, { email, emailVerificationTime: now, updatedAt: now });
    }
    return existing._id;
  }

  if (input.type === 'credentials' && input.providerId === 'password') {
    const email = normalizedEmail(input.profile.email);
    if (!email) throw new Error('Email is invalid.');
    return ctx.db.insert('users', {
      email,
      name: displayName(input.profile.name) ?? FALLBACK_NAME,
      authProvider: 'email',
      createdAt: now,
      updatedAt: now,
    });
  }

  if (input.type !== 'oauth' || input.providerId !== 'apple') {
    throw new Error('Cannot create a user from this authentication flow.');
  }

  const email = verifiedEmail(input.profile);
  if (!email) throw new Error('Apple did not return a verified email.');
  const matches = await activeVerifiedEmailMatches(ctx, email);
  if (matches.length > 1) throw new Error('Account linking is ambiguous.');

  if (matches.length === 1) {
    await updateExistingAppleUser(ctx, matches[0]!, input.profile, now);
    return matches[0]!._id;
  }

  const image = safeImage(input.profile.image);
  return ctx.db.insert('users', {
    email,
    name: displayName(input.profile.name) ?? FALLBACK_NAME,
    ...(image ? { image } : {}),
    emailVerificationTime: now,
    authProvider: 'apple',
    createdAt: now,
    updatedAt: now,
  });
}

type CreateOrUpdateUser = NonNullable<
  NonNullable<ConvexAuthConfig['callbacks']>['createOrUpdateUser']
>;

export const createOrUpdateAuthUser: CreateOrUpdateUser = async (genericCtx, args) =>
  upsertAuthUser(genericCtx as unknown as MutationCtx, {
    existingUserId: args.existingUserId as Id<'users'> | null,
    type: args.type,
    providerId: args.provider.id,
    profile: args.profile,
  });
