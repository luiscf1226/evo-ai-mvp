import { Component, type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppScreen, AppText } from '@/components/ui';
import { reportError, type ObservabilityOperation } from '@/lib/observability';
import { spacing } from '@/lib/theme';

type ScreenErrorBoundaryProps = {
  children: (retryKey: number) => ReactNode;
  /** Friendly Spanish title shown when a render/query throws. */
  title: string;
  /** Short recovery hint under the title. */
  message: string;
  tone?: 'default' | 'mint' | 'sky' | 'lavender';
  /** When set, reports a privacy-safe operation failure (no error payload). */
  reportOperation?: ObservabilityOperation;
};

type BoundaryState = {
  error: boolean;
  retryKey: number;
};

/**
 * Shared screen error boundary for tab/settings surfaces.
 * Children receive a retryKey so remounting clears a failed query tree.
 */
export class ScreenErrorBoundary extends Component<ScreenErrorBoundaryProps, BoundaryState> {
  state: BoundaryState = { error: false, retryKey: 0 };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { error: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    if (this.props.reportOperation) {
      reportError(this.props.reportOperation, error.name);
    }
  }

  retry = () => {
    this.setState(({ retryKey }) => ({ error: false, retryKey: retryKey + 1 }));
  };

  render() {
    if (this.state.error) {
      return (
        <AppScreen tone={this.props.tone ?? 'sky'}>
          <View style={styles.centeredState}>
            <AppText align="center" variant="h2">
              {this.props.title}
            </AppText>
            <AppText align="center" tone="muted">
              {this.props.message}
            </AppText>
            <AppButton
              accessibilityLabel="Reintentar"
              label="Reintentar"
              onPress={this.retry}
              variant="navy"
            />
          </View>
        </AppScreen>
      );
    }

    return this.props.children(this.state.retryKey);
  }
}

const styles = StyleSheet.create({
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
});
