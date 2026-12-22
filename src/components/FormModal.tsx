import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, Radius, Shadows, Spacing } from '../constants/theme';

export interface FormModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  iconName?: keyof typeof MaterialCommunityIcons.glyphMap;
  children: React.ReactNode;
}

/**
 * Bottom Sheet Modal modern untuk formulir input (Progressive Disclosure)
 * Menggantikan inline form untuk decluttering antarmuka utama.
 * Mendukung penanganan keyboard deterministik pada Android (edge-to-edge/Modal Dialog) dan iOS.
 */
export const FormModal: React.FC<FormModalProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  iconName: _iconName = 'plus-circle-outline',
  children,
}) => {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [overlayHeight, setOverlayHeight] = useState(0);
  const [baseOverlayHeight, setBaseOverlayHeight] = useState(0);

  useEffect(() => {
    if (!visible || Platform.OS !== 'android') {
      return;
    }

    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      const nextHeight = event?.endCoordinates?.height ?? 0;
      setKeyboardHeight(nextHeight);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible]);

  const activeKeyboardHeight = visible ? keyboardHeight : 0;

  const handleOverlayLayout = (event: LayoutChangeEvent) => {
    const measuredHeight = event.nativeEvent.layout.height;
    setOverlayHeight(measuredHeight);
    if (activeKeyboardHeight === 0 && measuredHeight > 0) {
      setBaseOverlayHeight((prev) => Math.max(prev, measuredHeight));
    }
  };

  // Pada Android: cek apakah sistem sudah mengecilkan window Modal secara otomatis (adjustResize).
  // Jika belum (edge-to-edge / adjustPan), angkat bottom sheet tepat di atas keyboard agar input tidak tertutup.
  const baseHeight = baseOverlayHeight || overlayHeight || windowHeight;
  const currentHeight = overlayHeight || windowHeight;
  const osAlreadyResized =
    Platform.OS === 'android' &&
    activeKeyboardHeight > 0 &&
    baseHeight - currentHeight >= activeKeyboardHeight * 0.5;

  const androidKeyboardInset =
    Platform.OS === 'android' && !osAlreadyResized ? activeKeyboardHeight : 0;

  const availableVisibleHeight = Math.max(
    240,
    currentHeight - androidKeyboardInset - insets.top - 16
  );
  const maxSheetHeight = Math.round(availableVisibleHeight * 0.9);
  const isKeyboardOpen = activeKeyboardHeight > 0;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[
          styles.modalOverlay,
          androidKeyboardInset > 0 && { paddingBottom: androidKeyboardInset },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        onLayout={handleOverlayLayout}
      >
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.backdropTouch} />
        </TouchableWithoutFeedback>

        <View
          style={[
            styles.sheetContainer,
            {
              maxHeight: maxSheetHeight,
              paddingBottom: isKeyboardOpen
                ? 12
                : Math.max(insets.bottom, 16) + 12,
            },
          ]}
        >
          {/* Drag Handle Indicator */}
          <View style={styles.dragHandleContainer}>
            <View style={styles.dragHandlePill} />
          </View>

          {/* Modal Header */}
          <View style={styles.headerRow}>
            <View style={styles.titleCol}>
              <Text style={styles.titleText}>{title}</Text>
              {subtitle ? (
                <Text style={styles.subtitleText}>{subtitle}</Text>
              ) : null}
            </View>

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityLabel="Tutup formulir"
            >
              <MaterialCommunityIcons
                name="close"
                size={20}
                color={ThemeColors.textSecondary}
              />
            </TouchableOpacity>
          </View>

          {/* Form Scrollable Content */}
          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.42)',
    justifyContent: 'flex-end',
  },
  backdropTouch: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: ThemeColors.surface,
    borderTopLeftRadius: Radius.sheetTop,
    borderTopRightRadius: Radius.sheetTop,
    flexShrink: 1,
    ...Shadows.sheetTop,
  },
  dragHandleContainer: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  dragHandlePill: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: ThemeColors.outlineStrong,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.margin,
    paddingTop: 4,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: ThemeColors.border,
  },
  titleCol: {
    flex: 1,
    paddingRight: Spacing.sm,
  },
  titleText: {
    fontSize: 17,
    fontWeight: '600',
    color: ThemeColors.text,
    letterSpacing: -0.2,
  },
  subtitleText: {
    fontSize: 13,
    color: ThemeColors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: ThemeColors.surfaceLow,
    justifyContent: 'center',
    alignItems: 'center',
  },
  formScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  formContent: {
    paddingHorizontal: Spacing.margin,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
  },
});
