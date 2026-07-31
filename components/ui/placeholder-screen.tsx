import { type Href, Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/lib/theme';

import { AppScreen } from './app-screen';
import { AppText } from './app-text';
import { GlassCard } from './glass-card';

export type PlaceholderLink = {
  label: string;
  href: Href;
};

type PlaceholderScreenProps = {
  /** Route group this screen belongs to, e.g. `(auth)`. */
  group: string;
  title: string;
  description: string;
  /** Issue that will build the real screen, e.g. `Issue 05`. */
  builtBy: string;
  links?: PlaceholderLink[];
};

/**
 * Temporary route shell. It intentionally uses the real Issue 02 primitives so
 * foundation routes cannot drift into one-off visual styles.
 */
export function PlaceholderScreen({
  group,
  title,
  description,
  builtBy,
  links = [],
}: PlaceholderScreenProps) {
  return (
    <AppScreen>
      <View style={styles.content}>
        <AppText variant="overline" tone="lavender">
          {group}
        </AppText>
        <AppText variant="h1">{title}</AppText>
        <AppText tone="muted">{description}</AppText>

        <GlassCard tone="lavender" style={styles.badge}>
          <AppText variant="caption" tone="lavender" style={styles.badgeText}>
            Se construye en {builtBy}
          </AppText>
        </GlassCard>

        {links.length > 0 ? (
          <View style={styles.links}>
            {links.map((link) => (
              <Link key={link.label} href={link.href} style={styles.link}>
                {link.label}
              </Link>
            ))}
          </View>
        ) : null}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.sm,
  },
  badge: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.round,
  },
  badgeText: {
    fontWeight: '700',
  },
  links: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  link: {
    color: colors.skyDeep,
    fontSize: 15,
    fontWeight: '700',
  },
});
