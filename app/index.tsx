import { useState } from 'react';
import { Image } from 'expo-image';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ProgressRing, RewardCard, StatPill } from '@/components/gamification';
import { MissionBubble } from '@/components/missions';
import { PetStage } from '@/components/pet';
import { ConvexHealthCard } from '@/components/system';
import {
  AppButton,
  AppScreen,
  AppText,
  BottomTabBar,
  GlassCard,
  IconButton,
  PrimaryButton,
  ProgressBar,
  PromptChip,
  SecondaryButton,
  type BottomTabItem,
} from '@/components/ui';
import { colors, radius, shadows, spacing } from '@/lib/theme';

const logo = require('@/assets/images/icon.png');
const homeHero = require('@/assets/mvp/evo-ai-home-hero.png');

const MVP_ASSETS = [
  {
    name: 'Pet final',
    source: require('@/assets/mvp/evo-ai-pet-final-reference.png'),
  },
  {
    name: 'Estados',
    source: require('@/assets/mvp/evo-ai-pet-states-sheet.png'),
  },
  {
    name: 'Recompensas',
    source: require('@/assets/mvp/evo-ai-reward-icons-sheet.png'),
  },
  {
    name: 'Planes',
    source: require('@/assets/mvp/evo-ai-pet-plan-tiers-sheet.png'),
  },
  {
    name: 'Home hero',
    source: homeHero,
  },
  {
    name: 'Avatares',
    source: require('@/assets/mvp/evo-ai-non-human-avatar-options.png'),
  },
] as const;

const PROMPTS = [
  'Quiero tener más disciplina',
  'Quiero mejorar mi físico',
  'Quiero avanzar en mi carrera',
] as const;

const TAB_ITEMS: readonly BottomTabItem[] = [
  { key: 'home', label: 'Home', icon: '⌂' },
  { key: 'progress', label: 'Progreso', icon: '↗' },
  { key: 'friends', label: 'Amigos', icon: '◇' },
  { key: 'profile', label: 'Perfil', icon: '●' },
];

export default function StyleGuideScreen() {
  const [activeTab, setActiveTab] = useState('home');
  const [completedMission, setCompletedMission] = useState(false);
  const [selectedPrompt, setSelectedPrompt] = useState<string>(PROMPTS[0]);
  const [started, setStarted] = useState(false);

  return (
    <AppScreen scroll scrollProps={{ contentInsetAdjustmentBehavior: 'automatic' }}>
      <View style={styles.hero}>
        <View style={styles.brandRow}>
          <Image source={logo} style={styles.logo} contentFit="contain" />
          <View style={styles.brandCopy}>
            <AppText variant="overline" tone="lavender">
              Issue 02 · style guide
            </AppText>
            <AppText variant="display">Evo, con intención.</AppText>
          </View>
        </View>
        <AppText tone="muted" style={styles.heroCopy}>
          Un sistema visual pet-first: cálido, premium y optimista, diseñado para que cada pequeño
          paso se sienta como evolución.
        </AppText>

        <View style={styles.palette}>
          {[
            ['Mint', colors.mint],
            ['Sky', colors.sky],
            ['Lavender', colors.lavender],
            ['Coral', colors.coral],
            ['Navy', colors.navy],
          ].map(([label, color]) => (
            <View key={label} style={styles.swatchItem}>
              <View style={[styles.swatch, { backgroundColor: color }]} />
              <AppText variant="caption" tone="muted">
                {label}
              </AppText>
            </View>
          ))}
        </View>
      </View>

      <ConvexHealthCard />

      <Section
        eyebrow="Pet-first surface"
        title="Evo guía el día"
        description="Las misiones viven alrededor del pet, no en una lista larga."
      >
        <PetStage
          imageSource={homeHero}
          level={4}
          progress={86}
          message="¿Empezamos con la más fácil? Son solo 5 minutos y te deja a 100 XP del nivel 5."
          title="Buenos días, Luis"
        >
          <MissionBubble
            completed={completedMission}
            duration="20 min"
            onPress={() => setCompletedMission((current) => !current)}
            reward="+20 XP"
            style={styles.missionTop}
            title="Caminar 20 minutos"
            tone="mint"
          />
          <MissionBubble
            duration="5 min"
            reward="+10 XP"
            style={styles.missionRight}
            title="Preparar la ropa"
            tone="sky"
          />
          <MissionBubble
            duration="2 min"
            reward="+10 XP"
            style={styles.missionBottom}
            title="Hacer check-in"
            tone="lavender"
          />
        </PetStage>
      </Section>

      <Section
        eyebrow="Gamificación"
        title="Progreso que se entiende"
        description="Nivel, XP, racha y coins usan el mismo lenguaje compacto."
      >
        <View style={styles.statGrid}>
          <StatPill icon="✦" label="nivel" tone="sky" value="4" style={styles.stat} />
          <StatPill icon="↗" label="XP total" tone="lavender" value="690" style={styles.stat} />
          <StatPill icon="♨" label="racha" tone="coral" value="7 días" style={styles.stat} />
          <StatPill icon="●" label="coins" tone="gold" value="130" style={styles.stat} />
        </View>

        <GlassCard tone="navy" style={styles.progressCard}>
          <ProgressRing color={colors.mint} inverse label="nivel 5" value={86} />
          <View style={styles.progressCopy}>
            <AppText variant="h3" tone="inverse">
              Tu evolución
            </AppText>
            <AppText variant="caption" tone="inverse" style={styles.inverseMuted}>
              Te faltan 110 XP para subir de nivel y desbloquear Aura «Brote».
            </AppText>
            <ProgressBar
              color={colors.mint}
              label="Progreso semanal"
              max={400}
              showValue
              trackColor="rgba(255,255,255,0.18)"
              value={320}
            />
          </View>
        </GlassCard>
      </Section>

      <Section
        eyebrow="Controles"
        title="Acciones claras, tono humano"
        description="CTAs sólidos para avanzar; superficies ligeras para ajustar o conversar."
      >
        <View style={styles.controlStack}>
          <PrimaryButton
            fullWidth
            iconRight={<AppText variant="bodyStrong">→</AppText>}
            label={started ? 'Misión iniciada' : 'Empezar misión'}
            onPress={() => setStarted((current) => !current)}
          />
          <SecondaryButton fullWidth label="Hablar con Evo" />
          <AppButton fullWidth label="Activar plan" variant="navy" />
          <View style={styles.iconRow}>
            <IconButton icon={<AppText variant="h3">←</AppText>} label="Volver" variant="surface" />
            <IconButton
              icon={
                <AppText variant="h3" tone="inverse">
                  ✦
                </AppText>
              }
              label="Evo"
              variant="navy"
            />
            <IconButton
              icon={<AppText variant="h3">⋯</AppText>}
              label="Más opciones"
              variant="tinted"
            />
          </View>
        </View>

        <AppText variant="overline" tone="muted" style={styles.subsectionLabel}>
          Prompt chips
        </AppText>
        <View style={styles.chips}>
          {PROMPTS.map((prompt) => (
            <PromptChip
              key={prompt}
              label={prompt}
              onPress={() => setSelectedPrompt(prompt)}
              selected={selectedPrompt === prompt}
            />
          ))}
        </View>
      </Section>

      <Section
        eyebrow="Recompensas"
        title="Deseables, no ruidosas"
        description="Cada premio explica qué desbloquea y cuánto falta."
      >
        <ScrollView
          contentContainerStyle={styles.rewardRow}
          horizontal
          showsHorizontalScrollIndicator={false}
        >
          <RewardCard
            icon="✦"
            meta="Listo"
            subtitle="Desbloqueada por tu primera semana."
            title="Aura Brote"
          />
          <RewardCard
            icon="♨"
            meta="7 días"
            subtitle="Sostén tu racha dos días más."
            title="Insignia Racha"
            progress={78}
          />
          <RewardCard
            icon="⌁"
            locked
            meta="Nivel 5"
            subtitle="Sube de nivel para equiparlo."
            title="Auriculares"
            progress={86}
          />
        </ScrollView>
      </Section>

      <Section
        eyebrow="Assets MVP"
        title="Biblioteca validada"
        description="Los seis assets fuente cargan desde el bundle de Expo."
      >
        <View style={styles.assetGrid}>
          {MVP_ASSETS.map((asset) => (
            <GlassCard key={asset.name} padded={false} style={styles.assetCard}>
              <Image source={asset.source} style={styles.assetImage} contentFit="cover" />
              <View style={styles.assetLabel}>
                <AppText variant="caption" style={styles.assetLabelText}>
                  {asset.name}
                </AppText>
                <View style={styles.assetCheck}>
                  <AppText variant="caption" tone="inverse">
                    ✓
                  </AppText>
                </View>
              </View>
            </GlassCard>
          ))}
        </View>
      </Section>

      <Section
        eyebrow="Navegación"
        title="El loop siempre a mano"
        description="Home, Progreso, Amigos y Perfil siguen el artefacto."
      >
        <BottomTabBar activeKey={activeTab} items={TAB_ITEMS} onChange={setActiveTab} />
      </Section>

      <GlassCard style={styles.closingCard} tone="mint">
        <AppText variant="overline" tone="mint">
          Foundation ready
        </AppText>
        <AppText variant="h2">Listo para construir las pantallas reales.</AppText>
        <AppText tone="muted">
          Los siguientes issues ya pueden reutilizar tokens, superficies, CTAs, progreso,
          recompensas, navegación y el escenario principal de Evo.
        </AppText>
      </GlassCard>
    </AppScreen>
  );
}

type SectionProps = {
  children: React.ReactNode;
  description: string;
  eyebrow: string;
  title: string;
};

function Section({ children, description, eyebrow, title }: SectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <AppText variant="overline" tone="lavender">
          {eyebrow}
        </AppText>
        <AppText variant="h2">{title}</AppText>
        <AppText tone="muted">{description}</AppText>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing['2xl'],
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  logo: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
  },
  brandCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  heroCopy: {
    maxWidth: 540,
    fontSize: 17,
    lineHeight: 25,
  },
  palette: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  swatchItem: {
    alignItems: 'center',
    gap: spacing.xxs,
  },
  swatch: {
    width: 42,
    height: 42,
    borderRadius: radius.round,
    borderWidth: 4,
    borderColor: colors.surface,
    ...shadows.soft,
  },
  section: {
    gap: spacing.lg,
    paddingVertical: spacing['2xl'],
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sectionHeader: {
    maxWidth: 560,
    gap: spacing.xs,
  },
  missionTop: {
    position: 'absolute',
    top: 30,
    left: 12,
  },
  missionRight: {
    position: 'absolute',
    top: 170,
    right: 12,
  },
  missionBottom: {
    position: 'absolute',
    bottom: 28,
    left: 18,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  stat: {
    flexGrow: 1,
    flexBasis: 148,
  },
  progressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
  },
  progressCopy: {
    flex: 1,
    gap: spacing.sm,
  },
  inverseMuted: {
    opacity: 0.72,
  },
  controlStack: {
    gap: spacing.sm,
    maxWidth: 480,
  },
  iconRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  subsectionLabel: {
    marginTop: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  rewardRow: {
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  assetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  assetCard: {
    flexGrow: 1,
    flexBasis: 200,
    minWidth: 0,
  },
  assetImage: {
    width: '100%',
    height: 148,
    backgroundColor: colors.surfaceMuted,
  },
  assetLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.sm,
  },
  assetLabelText: {
    flex: 1,
    fontWeight: '700',
  },
  assetCheck: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.round,
    backgroundColor: colors.success,
  },
  closingCard: {
    gap: spacing.sm,
    marginTop: spacing['2xl'],
    marginBottom: spacing.lg,
    padding: spacing.xl,
  },
});
