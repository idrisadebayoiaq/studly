import { Platform, KeyboardAvoidingView, KeyboardAvoidingViewProps, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = KeyboardAvoidingViewProps & {
  /** Extra offset (tab bar, custom chrome). */
  extraOffset?: number;
  /** Approximate nav header height to include (default 56 when includeHeader). */
  includeHeader?: boolean;
};

/**
 * Keeps focused inputs visible above the keyboard.
 * Android uses softwareKeyboardLayoutMode=resize — avoid KeyboardAvoidingView there
 * (padding + resize double-shifts and covers the composer).
 */
export function KeyboardScreen({
  children,
  style,
  extraOffset = 0,
  includeHeader = true,
  keyboardVerticalOffset,
  ...rest
}: Props) {
  const insets = useSafeAreaInsets();
  const headerApprox = includeHeader ? 56 : 0;

  if (Platform.OS === 'android') {
    return <View style={[styles.flex, style]}>{children}</View>;
  }

  const offset =
    keyboardVerticalOffset ?? headerApprox + Math.max(insets.bottom * 0.15, 0) + extraOffset;

  return (
    <KeyboardAvoidingView
      style={[styles.flex, style]}
      behavior="padding"
      keyboardVerticalOffset={offset}
      {...rest}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
