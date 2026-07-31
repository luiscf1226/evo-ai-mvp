import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PLACEHOLDER_PALETTE as C } from '@/lib/constants/palette';
import { ROUTES } from '@/lib/constants/routes';
import { env } from '@/lib/env';

const logo = require('@/assets/images/icon.png');

const DESTINATIONS = [
  {
    href: ROUTES.auth.welcome,
    group: '(auth)',
    title: 'Bienvenida',
    caption: 'Pantallas 1-2 · promesa y sign in',
    accent: C.mint,
  },
  {
    href: ROUTES.onboarding.setup,
    group: '(onboarding)',
    title: 'Onboarding',
    caption: 'Pantallas 2-3 · areas, objetivo y plan IA',
    accent: C.sky,
  },
  {
    href: ROUTES.tabs.home,
    group: '(tabs)',
    title: 'App',
    caption: 'Pantallas 4-6 · Home, Progreso, Amigos, Perfil',
    accent: C.lavender,
  },
] as const;

export default function EntryScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <View style={styles.hero}>
          <Image source={logo} style={styles.logo} contentFit="contain" />
          <Text style={styles.title}>Evo AI</Text>
          <Text style={styles.subtitle}>
            Tu compañero de crecimiento. El pet coordina tus misiones diarias.
          </Text>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>Foundation lista · env: {env.appEnv}</Text>
          </View>
        </View>

        <View style={styles.cards}>
          {DESTINATIONS.map((destination) => (
            <Link key={destination.group} href={destination.href} asChild>
              <Pressable style={styles.card}>
                <View style={[styles.cardAccent, { backgroundColor: destination.accent }]} />
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle}>{destination.title}</Text>
                  <Text style={styles.cardCaption}>{destination.caption}</Text>
                </View>
                <Text style={styles.cardGroup}>{destination.group}</Text>
              </Pressable>
            </Link>
          ))}
        </View>

        <Text style={styles.footnote}>
          Pantalla temporal del Issue 01. La UI real llega con el tema (Issue 02) y el Home
          pet-first (Issue 19).
        </Text>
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
    paddingHorizontal: 24,
    paddingVertical: 12,
    justifyContent: 'space-between',
  },
  hero: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 24,
  },
  logo: {
    width: 132,
    height: 132,
    borderRadius: 32,
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: C.navy,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    color: C.muted,
    paddingHorizontal: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.mint,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.muted,
  },
  cards: {
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: C.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  cardAccent: {
    width: 6,
    height: 40,
    borderRadius: 3,
  },
  cardBody: {
    flex: 1,
    gap: 3,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: C.navy,
  },
  cardCaption: {
    fontSize: 13,
    color: C.muted,
  },
  cardGroup: {
    fontSize: 11,
    fontWeight: '700',
    color: C.lavender,
  },
  footnote: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    color: C.muted,
    paddingBottom: 8,
  },
});
