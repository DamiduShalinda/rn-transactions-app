import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetModalProvider,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { PropsWithChildren, useEffect, useMemo, useRef } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBudgetTheme } from '@/hooks/use-budget-theme';

type BottomSheetProps = PropsWithChildren<{
  isVisible: boolean;
  onClose: () => void;
  snapPoints?: string[];
}>;

export function BottomSheet({ isVisible, onClose, snapPoints: providedSnapPoints, children }: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useBudgetTheme();
  const modalRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => providedSnapPoints ?? ['75%'], [providedSnapPoints]);

  useEffect(() => {
    if (isVisible) {
      modalRef.current?.present();
      return;
    }

    if (modalRef.current) {
      modalRef.current.dismiss();
    }
  }, [isVisible]);

  function renderBackdrop(props: BottomSheetBackdropProps) {
    return (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={isDark ? 0.62 : 0.2}
        pressBehavior="close"
      />
    );
  }

  return (
    <BottomSheetModal
      ref={modalRef}
      index={0}
      snapPoints={snapPoints}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      onDismiss={onClose}
      backgroundStyle={[styles.sheetBackground, { backgroundColor: colors.surface, borderColor: colors.border }]}
      handleIndicatorStyle={[
        styles.handle,
        { backgroundColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(23,49,58,0.12)' },
      ]}
      handleStyle={styles.handleContainer}
      bottomInset={0}
      keyboardBehavior={Platform.OS === 'ios' ? 'interactive' : 'extend'}
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <BottomSheetScrollView
          contentContainerStyle={[styles.contentContainer, { paddingBottom: Math.max(insets.bottom, 8) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </BottomSheetScrollView>
      </KeyboardAvoidingView>
    </BottomSheetModal>
  );
}

export { BottomSheetModalProvider };

const styles = StyleSheet.create({
  sheetBackground: {
    borderColor: 'transparent',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
  },
  handleContainer: {
    paddingTop: 12,
  },
  handle: {
    borderRadius: 999,
    height: 5,
    width: 44,
  },
  contentContainer: {
    paddingHorizontal: 20,
  },
});
