import { type Href, Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PLACEHOLDER_PALETTE as C } from '@/lib/constants/palette';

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
 * Scaffolding screen used by the foundation route groups.
 *
 * Each of these is replaced by real UI in a later issue; the component exists so
 * the navigation graph is verifiable today without pre-empting the design work.
 */
export function PlaceholderScreen({
  group,
  title,
  description,
  builtBy,
  links = [],
}: PlaceholderScreenProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <Text style={styles.group}>{group}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Se construye en {builtBy}</Text>
        </View>

        {links.length > 0 && (
          <View style={styles.links}>
            {links.map((link) => (
              <Link key={`${link.label}`} href={link.href} style={styles.link}>
                {link.label}
              </Link>
            ))}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: C.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 10,
  },
  group: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: C.lavender,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: C.navy,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: C.muted,
  },
  badge: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.muted,
  },
  links: {
    marginTop: 18,
    gap: 12,
  },
  link: {
    fontSize: 15,
    fontWeight: '700',
    color: C.sky,
  },
});
