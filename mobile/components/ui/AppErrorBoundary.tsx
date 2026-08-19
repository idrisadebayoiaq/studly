import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LightTheme, FontSize, Spacing, Radius } from '@/constants/theme';

type Props = { children: ReactNode; onReset?: () => void };
type State = { hasError: boolean; message: string };

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Something went wrong' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AppErrorBoundary', error, info.componentStack);
    import('@/lib/sentry').then(({ captureException }) => {
      captureException(error, { componentStack: info.componentStack });
    }).catch(() => {});
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    const colors = LightTheme;
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Ionicons name="warning-outline" size={48} color={colors.error} />
        <Text style={[styles.title, { color: colors.text }]}>Something went wrong</Text>
        <Text style={[styles.message, { color: colors.textSecondary }]}>{this.state.message}</Text>
        <Pressable onPress={this.handleReset} style={[styles.btn, { backgroundColor: colors.primary }]}>
          <Text style={{ color: colors.white, fontWeight: '700' }}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  message: { fontSize: FontSize.sm, textAlign: 'center', lineHeight: 22 },
  btn: { marginTop: Spacing.md, paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md, borderRadius: Radius.md },
});
