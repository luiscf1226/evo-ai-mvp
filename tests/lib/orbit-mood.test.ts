import {
  getOrbitMoodAccessibilityLabel,
  getOrbitMoodAsset,
  mapBackendMoodToOrbitMood,
  resolveCoachOrbitMood,
  resolveHomeOrbitMood,
  resolveMorningCheckInOrbitMood,
  type OrbitMood,
} from '@/lib/pet/orbit-mood';

describe('orbit mood mapping', () => {
  const moods: OrbitMood[] = [
    'idle',
    'greeting',
    'thinking',
    'celebration',
    'encouragement',
    'sleepy',
  ];

  it.each(moods)('returns an asset and label for %s', (mood) => {
    expect(getOrbitMoodAsset(mood)).toBeTruthy();
    expect(getOrbitMoodAccessibilityLabel(mood).length).toBeGreaterThan(10);
  });

  it('maps backend moods without changing semantics', () => {
    expect(mapBackendMoodToOrbitMood('calm')).toBe('idle');
    expect(mapBackendMoodToOrbitMood('happy')).toBe('idle');
    expect(mapBackendMoodToOrbitMood('proud')).toBe('celebration');
    expect(mapBackendMoodToOrbitMood('focused')).toBe('thinking');
    expect(mapBackendMoodToOrbitMood('concerned')).toBe('encouragement');
    expect(mapBackendMoodToOrbitMood('sleepy')).toBe('sleepy');
  });

  it('celebrates on home when missions are complete or feedback is celebratory', () => {
    expect(
      resolveHomeOrbitMood({ backendMood: 'calm', celebrating: false, hasMissions: false }),
    ).toBe('celebration');
    expect(
      resolveHomeOrbitMood({ backendMood: 'calm', celebrating: true, hasMissions: true }),
    ).toBe('celebration');
    expect(
      resolveHomeOrbitMood({ backendMood: 'calm', celebrating: false, hasMissions: true }),
    ).toBe('idle');
  });

  it('uses encouragement for low morning mood and greeting otherwise', () => {
    expect(resolveMorningCheckInOrbitMood({ reportedMood: 2 })).toBe('encouragement');
    expect(resolveMorningCheckInOrbitMood({ reportedMood: 3 })).toBe('greeting');
    expect(resolveMorningCheckInOrbitMood({ reportedMood: 5 })).toBe('greeting');
  });

  it('switches coach mood while thinking', () => {
    expect(resolveCoachOrbitMood(false)).toBe('idle');
    expect(resolveCoachOrbitMood(true)).toBe('thinking');
  });
});
