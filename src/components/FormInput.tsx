import React, { useState } from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  TextInputProps,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { ThemeColors, Radius, Spacing } from '../constants/theme';

export interface FormInputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  containerStyle?: ViewStyle;
  inputStyle?: TextStyle;
  hint?: string;
}

export function FormInput({
  label,
  error,
  leftIcon,
  rightElement,
  containerStyle,
  inputStyle,
  hint,
  onFocus,
  onBlur,
  ...props
}: FormInputProps) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View
        style={[
          styles.inputContainer,
          isFocused && styles.focusedContainer,
          !!error && styles.errorContainer,
        ]}
      >
        {leftIcon && <View style={styles.leftIconContainer}>{leftIcon}</View>}
        <TextInput
          placeholderTextColor={ThemeColors.textMuted}
          selectionColor={ThemeColors.primary}
          underlineColorAndroid="transparent"
          disableFullscreenUI
          textAlignVertical="center"
          style={[styles.input, inputStyle]}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />
        {rightElement && (
          <View style={styles.rightElementContainer}>{rightElement}</View>
        )}
      </View>
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hintText}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: Spacing.md,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 6,
  },
  inputContainer: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 14,
  },
  focusedContainer: {
    borderColor: ThemeColors.primary,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
  },
  errorContainer: {
    borderColor: ThemeColors.loss,
    backgroundColor: '#FEF2F2',
  },
  input: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    includeFontPadding: false,
    fontSize: 14.5,
    color: ThemeColors.text,
  },
  leftIconContainer: {
    marginRight: 10,
  },
  rightElementContainer: {
    marginLeft: Spacing.sm,
  },
  errorText: {
    fontSize: 12,
    color: ThemeColors.loss,
    marginTop: 5,
    fontWeight: '500',
  },
  hintText: {
    fontSize: 12,
    color: ThemeColors.textSecondary,
    marginTop: 5,
  },
});
