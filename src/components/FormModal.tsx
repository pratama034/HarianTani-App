import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  TouchableWithoutFeedback,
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

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.backdropTouch} />
        </TouchableWithoutFeedback>

        <View
          style={[
            styles.sheetContainer,
            { paddingBottom: Math.max(insets.bottom, 16) + 12 },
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
    maxHeight: '86%',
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
  },
  formContent: {
    paddingHorizontal: Spacing.margin,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
  },
});
