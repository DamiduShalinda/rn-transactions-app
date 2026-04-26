import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetModalProvider,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
  type BottomSheetModalProps,
} from '@gorhom/bottom-sheet';
import { PropsWithChildren, useEffect, useMemo, useRef } from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBudgetTheme } from '@/hooks/use-budget-theme';

type BottomSheetProps = PropsWithChildren<{
  isVisible: boolean;
  onClose: () => void;
  snapPoints?: string[];
  fitToContent?: boolean;
  keyboardBehavior?: BottomSheetModalProps['keyboardBehavior'];
}>;

const MAX_DYNAMIC_HEIGHT_RATIO = 0.92;

export function BottomSheet({
  isVisible,
  onClose,
  snapPoints: providedSnapPoints,
  fitToContent = false,
  keyboardBehavior = 'interactive',
  children,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useBudgetTheme();
  const modalRef = useRef<BottomSheetModal>(null);
  const maxDynamicContentSize = Math.round(Dimensions.get('window').height * MAX_DYNAMIC_HEIGHT_RATIO);
  const snapPoints = useMemo(() => {
    if (fitToContent) {
      // With dynamic sizing enabled, content height is injected as a snap point.
      // Keep a valid static point so BottomSheetModal accepts the config.
      return ['100%'];
    }
    return providedSnapPoints ?? ['75%'];
  }, [fitToContent, providedSnapPoints]);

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
      enableDynamicSizing={fitToContent}
      maxDynamicContentSize={maxDynamicContentSize}
      keyboardBehavior={keyboardBehavior}
      keyboardBlurBehavior="restore"
      enableBlurKeyboardOnGesture
      android_keyboardInputMode="adjustResize">
      <BottomSheetScrollView
        contentContainerStyle={[styles.contentContainer, { paddingBottom: Math.max(insets.bottom, 8) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {children}
      </BottomSheetScrollView>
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
