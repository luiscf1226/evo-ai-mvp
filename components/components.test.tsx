import { fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { isBillingEnabled } from '@/lib/billing';

import { ProgressRing } from './gamification/progress-ring';
import { RewardCard } from './gamification/reward-card';
import { StatPill } from './gamification/stat-pill';
import { MissionBubble } from './missions/mission-bubble';
import { MissionTodoRow } from './missions/mission-todo-row';
import { PetStage } from './pet/pet-stage';
import { AppText } from './ui/app-text';
import { BottomTabBar } from './ui/bottom-tab-bar';
import { AppButton, IconButton, PrimaryButton, SecondaryButton } from './ui/buttons';
import { DeleteAccountModal } from './ui/delete-account-modal';
import { GlassCard } from './ui/glass-card';
import { LimitReachedModal } from './ui/limit-reached-modal';
import { ProgressBar } from './ui/progress-bar';
import { PromptChip } from './ui/prompt-chip';

describe('shared UI primitives', () => {
  it('renders AppText content with caller overrides', () => {
    const screen = render(
      <AppText align="center" tone="coral" variant="h2" style={{ opacity: 0.5 }}>
        Hola, Evo
      </AppText>,
    );

    expect(screen.getByText('Hola, Evo')).toHaveStyle({ textAlign: 'center', opacity: 0.5 });
  });

  it('runs enabled buttons and disables them while loading', () => {
    const onPress = jest.fn();
    const screen = render(<AppButton label="Continuar" onPress={onPress} />);
    fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
    expect(onPress).toHaveBeenCalledTimes(1);

    screen.rerender(<AppButton label="Continuar" loading onPress={onPress} />);
    const loadingButton = screen.getByRole('button', { name: 'Continuar' });
    expect(loadingButton.props.accessibilityState).toEqual({ busy: true, disabled: true });
    expect(screen.queryByText('Continuar')).toBeNull();
    fireEvent.press(loadingButton);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders button variants, icons, and icon-only controls accessibly', () => {
    const onIconPress = jest.fn();
    const screen = render(
      <>
        <PrimaryButton label="Guardar" iconLeft={<Text>+</Text>} />
        <SecondaryButton label="Cancelar" iconRight={<Text>→</Text>} />
        <IconButton icon={<Text>×</Text>} label="Cerrar" onPress={onIconPress} />
      </>,
    );

    expect(screen.getByText('+')).toBeTruthy();
    expect(screen.getByText('→')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onIconPress).toHaveBeenCalledTimes(1);
  });

  it('marks the active tab and reports tab changes', () => {
    const onChange = jest.fn();
    const screen = render(
      <BottomTabBar
        activeKey="home"
        items={[
          { key: 'home', icon: '⌂', label: 'Inicio' },
          { key: 'profile', icon: '○', label: 'Perfil' },
        ]}
        onChange={onChange}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Inicio' }).props.accessibilityState).toEqual({
      selected: true,
    });
    expect(screen.getByRole('tab', { name: 'Perfil' }).props.accessibilityState).toEqual({
      selected: false,
    });
    fireEvent.press(screen.getByRole('tab', { name: 'Perfil' }));
    expect(onChange).toHaveBeenCalledWith('profile');
  });

  it('clamps progress values and exposes the normalized percentage', () => {
    const screen = render(
      <ProgressBar accessibilityLabel="Progreso" max={0} showValue value={20} />,
    );
    const bar = screen.getByLabelText('Progreso');

    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 1, now: 1 });
    expect(screen.getByText('100%')).toBeTruthy();

    screen.rerender(<ProgressBar label="Meta" max={100} showValue value={-30} />);
    expect(screen.getByLabelText('Meta').props.accessibilityValue.now).toBe(0);
    expect(screen.getByText('0%')).toBeTruthy();
  });

  it('supports selected and unselected prompt chips', () => {
    const onPress = jest.fn();
    const screen = render(<PromptChip label="Salud" selected onPress={onPress} />);
    const chip = screen.getByRole('button');
    expect(chip.props.accessibilityState).toEqual({ selected: true });
    fireEvent.press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('applies card props without losing children or accessibility metadata', () => {
    const screen = render(
      <GlassCard accessibilityLabel="Resumen" padded={false} tone="navy">
        <Text>Contenido</Text>
      </GlassCard>,
    );
    expect(screen.getByLabelText('Resumen')).toBeTruthy();
    expect(screen.getByText('Contenido')).toBeTruthy();
  });

  it('hides LimitReachedModal content when not visible, and wires close/upgrade', () => {
    const onClose = jest.fn();
    const onUpgrade = jest.fn();
    const screen = render(
      <LimitReachedModal
        benefit="Este fondo requiere plan PRO."
        onClose={onClose}
        onUpgrade={onUpgrade}
        title="Ítem bloqueado"
        visible={false}
      />,
    );
    expect(screen.queryByText('Ítem bloqueado')).toBeNull();

    screen.rerender(
      <LimitReachedModal
        benefit="Este fondo requiere plan PRO."
        onClose={onClose}
        onUpgrade={onUpgrade}
        title="Ítem bloqueado"
        visible
      />,
    );
    expect(screen.getByText('Ítem bloqueado')).toBeTruthy();
    expect(screen.getByText('Este fondo requiere plan PRO.')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Ver planes' }));
    expect(onUpgrade).toHaveBeenCalledTimes(1);

    fireEvent.press(screen.getByRole('button', { name: 'Ahora no' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('offers only a close action in LimitReachedModal when billing is unavailable', () => {
    jest.mocked(isBillingEnabled).mockReturnValueOnce(false);
    const onClose = jest.fn();
    const screen = render(
      <LimitReachedModal
        benefit="Este fondo requiere plan PRO."
        onClose={onClose}
        onUpgrade={jest.fn()}
        title="Ítem bloqueado"
        visible
      />,
    );
    expect(screen.queryByRole('button', { name: 'Ver planes' })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Entendido' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('hides DeleteAccountModal content when not visible, and wires cancel/confirm', () => {
    const onClose = jest.fn();
    const onConfirm = jest.fn();
    const screen = render(
      <DeleteAccountModal
        deleting={false}
        onClose={onClose}
        onConfirm={onConfirm}
        visible={false}
      />,
    );
    expect(screen.queryByText('¿Eliminar tu cuenta?')).toBeNull();

    screen.rerender(
      <DeleteAccountModal deleting={false} onClose={onClose} onConfirm={onConfirm} visible />,
    );
    expect(screen.getByText('¿Eliminar tu cuenta?')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Eliminar cuenta' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('disables DeleteAccountModal actions while deleting', () => {
    const screen = render(
      <DeleteAccountModal deleting onClose={jest.fn()} onConfirm={jest.fn()} visible />,
    );
    expect(screen.getByRole('button', { name: 'Cancelar' }).props.accessibilityState.disabled).toBe(
      true,
    );
  });

  it('ignores DeleteAccountModal backdrop dismissal while deleting', () => {
    const onClose = jest.fn();
    const screen = render(
      <DeleteAccountModal deleting onClose={onClose} onConfirm={jest.fn()} visible />,
    );
    fireEvent.press(screen.getByLabelText('Cerrar'));
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('gamification and mission components', () => {
  it('normalizes ring progress and exposes its label', () => {
    const screen = render(<ProgressRing label="Nivel" max={50} value={80} />);
    const ring = screen.getByLabelText('Nivel: 100%');
    expect(ring.props.accessibilityValue).toEqual({ min: 0, max: 50, now: 50 });
    expect(screen.getByText('100%')).toBeTruthy();
  });

  it('renders locked rewards with optional progress and metadata', () => {
    const screen = render(
      <RewardCard
        icon="★"
        locked
        meta="Nivel 5"
        progress={35}
        subtitle="Completa cinco misiones"
        title="Aura"
      />,
    );

    expect(screen.getByLabelText('Aura. Completa cinco misiones. Bloqueado')).toBeTruthy();
    expect(screen.getByText('Nivel 5')).toBeTruthy();
    expect(screen.getByLabelText('Progreso de Aura')).toBeTruthy();
  });

  it('renders stat pills with and without an icon', () => {
    const screen = render(
      <>
        <StatPill icon="⚡" label="Racha" tone="gold" value={7} />
        <StatPill label="Nivel" value="12" />
      </>,
    );
    expect(screen.getByLabelText('Racha: 7')).toBeTruthy();
    expect(screen.getByLabelText('Nivel: 12')).toBeTruthy();
    expect(screen.getByText('⚡')).toBeTruthy();
  });

  it('announces mission state and only behaves like a button when interactive', () => {
    const onPress = jest.fn();
    const screen = render(
      <MissionBubble completed duration="10 min" onPress={onPress} reward="15 XP" title="Leer" />,
    );
    const mission = screen.getByRole('button', { name: 'Leer. 10 min. 15 XP' });
    expect(mission.props.accessibilityState).toEqual({ checked: true });
    expect(screen.getByText('✓')).toBeTruthy();
    fireEvent.press(mission);
    expect(onPress).toHaveBeenCalledTimes(1);

    screen.rerender(<MissionBubble duration="5 min" reward="5 XP" title="Respirar" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByLabelText('Respirar. 5 min. 5 XP')).toBeTruthy();
  });

  it('renders a todo checklist row with complete checkbox', () => {
    const onPress = jest.fn();
    const onToggleComplete = jest.fn();
    const screen = render(
      <MissionTodoRow
        duration="15 min"
        onPress={onPress}
        onToggleComplete={onToggleComplete}
        reward="10 XP · 2 coins"
        selected
        title="Beber agua"
      />,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Beber agua. 15 min. 10 XP · 2 coins' }));
    fireEvent.press(screen.getByRole('checkbox', { name: 'Completar Beber agua' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onToggleComplete).toHaveBeenCalledTimes(1);
  });

  it('renders pet progress, message, image, and mission children', () => {
    const screen = render(
      <PetStage
        imageSource={{ uri: 'https://example.test/pet.png' }}
        level={3}
        message="¡Vamos por una misión!"
        progress={125}
        title="Orbit está listo"
      >
        <Text>Misión flotante</Text>
      </PetStage>,
    );

    expect(screen.getByText('Orbit está listo')).toBeTruthy();
    // `progress` is a percentage, so without a real XP remainder the copy stays in percent.
    expect(screen.getByText('Nivel 3 · 0% para avanzar')).toBeTruthy();
    expect(screen.getByText('¡Vamos por una misión!')).toBeTruthy();
    expect(screen.getByText('Misión flotante')).toBeTruthy();
    expect(screen.getByLabelText('Orbit')).toBeTruthy();
    expect(screen.getByLabelText('Progreso al nivel 4')).toBeTruthy();
  });

  it('reports the real XP remainder instead of the percentage when it is supplied', () => {
    const screen = render(
      <PetStage
        imageSource={{ uri: 'https://example.test/pet.png' }}
        level={3}
        progress={40}
        xpToNextLevel={320}
      />,
    );

    expect(screen.getByText('Nivel 3 · 320 XP para avanzar')).toBeTruthy();
    expect(screen.queryByText('Nivel 3 · 60 XP para avanzar')).toBeNull();
  });
});
