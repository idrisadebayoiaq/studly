import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { ConfirmDialog, type ConfirmOption } from '@/components/ui/ConfirmDialog';

type ConfirmInput = {
  title: string;
  message?: string;
  icon?: keyof typeof import('@expo/vector-icons').Ionicons.glyphMap;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
};

type ActionSheetInput = {
  title: string;
  message?: string;
  icon?: keyof typeof import('@expo/vector-icons').Ionicons.glyphMap;
  options: ConfirmOption[];
};

type DialogState = {
  visible: boolean;
  title: string;
  message?: string;
  icon?: keyof typeof import('@expo/vector-icons').Ionicons.glyphMap;
  options: ConfirmOption[];
};

type ConfirmDialogContextValue = {
  confirm: (input: ConfirmInput) => void;
  choose: (input: ActionSheetInput) => void;
};

const ConfirmDialogContext = createContext<ConfirmDialogContextValue | null>(null);

export function ConfirmDialogProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DialogState | null>(null);

  const confirm = useCallback((input: ConfirmInput) => {
    setState({
      visible: true,
      title: input.title,
      message: input.message,
      icon: input.icon,
      options: [
        { label: input.cancelLabel ?? 'Cancel', onPress: () => {}, variant: 'default' },
        {
          label: input.confirmLabel ?? 'Confirm',
          onPress: input.onConfirm,
          variant: input.destructive ? 'destructive' : 'primary',
        },
      ],
    });
  }, []);

  const choose = useCallback((input: ActionSheetInput) => {
    setState({
      visible: true,
      title: input.title,
      message: input.message,
      icon: input.icon,
      options: [
        ...input.options,
        { label: 'Cancel', onPress: () => {}, variant: 'default' },
      ],
    });
  }, []);

  const close = useCallback(() => setState(null), []);

  const value = useMemo(() => ({ confirm, choose }), [choose, confirm]);

  return (
    <ConfirmDialogContext.Provider value={value}>
      {children}
      {state ? (
        <ConfirmDialog
          visible={state.visible}
          title={state.title}
          message={state.message}
          icon={state.icon}
          options={state.options}
          onClose={close}
        />
      ) : null}
    </ConfirmDialogContext.Provider>
  );
}

export function useConfirmDialog() {
  const ctx = useContext(ConfirmDialogContext);
  if (!ctx) throw new Error('useConfirmDialog must be used within ConfirmDialogProvider');
  return ctx;
}
