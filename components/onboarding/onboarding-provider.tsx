import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export type GrowthArea =
  'health_wellness' | 'career_studies' | 'relationships_social' | 'personal_growth';
export type PetStyle = 'calm' | 'focus' | 'spark';
export type AvatarStyle = 'mint' | 'sky' | 'lavender';

export type OnboardingDraft = {
  selectedAreas: GrowthArea[];
  goalText: string;
  petStyle: PetStyle;
  avatarStyle: AvatarStyle;
};

type OnboardingContextValue = OnboardingDraft & {
  step: number;
  setStep: (step: number) => void;
  toggleArea: (area: GrowthArea) => void;
  setGoalText: (text: string) => void;
  setPetStyle: (style: PetStyle) => void;
  setAvatarStyle: (style: AvatarStyle) => void;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState(0);
  const [selectedAreas, setSelectedAreas] = useState<GrowthArea[]>([]);
  const [goalText, setGoalText] = useState('');
  const [petStyle, setPetStyle] = useState<PetStyle>('calm');
  const [avatarStyle, setAvatarStyle] = useState<AvatarStyle>('mint');

  const value = useMemo<OnboardingContextValue>(
    () => ({
      step,
      setStep,
      selectedAreas,
      toggleArea(area) {
        setSelectedAreas((current) =>
          current.includes(area) ? current.filter((item) => item !== area) : [...current, area],
        );
      },
      goalText,
      setGoalText,
      petStyle,
      setPetStyle,
      avatarStyle,
      setAvatarStyle,
    }),
    [avatarStyle, goalText, petStyle, selectedAreas, step],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboardingDraft() {
  const context = useContext(OnboardingContext);
  if (!context) throw new Error('useOnboardingDraft must be used inside OnboardingProvider');
  return context;
}
