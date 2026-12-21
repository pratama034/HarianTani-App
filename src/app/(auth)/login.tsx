import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, Radius, Spacing } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { FormInput } from '../../components/FormInput';
import { PrimaryButton } from '../../components/PrimaryButton';
import { SecondaryButton } from '../../components/SecondaryButton';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async () => {
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Harap isi alamat email dan kata sandi.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await login(trimmedEmail, password);
      if (res.success) {
        router.replace('/(tabs)');
      } else {
        setErrorMessage(res.error || 'Email atau kata sandi tidak valid.');
      }
    } catch {
      setErrorMessage('Terjadi kendala pada sistem. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBiometricPrompt = () => {
    Alert.alert(
      'Autentikasi Biometrik',
      'Masuk dengan sidik jari tersedia setelah Anda masuk menggunakan email dan kata sandi terdaftar.',
      [{ text: 'Mengerti' }]
    );
  };

  const handleForgotPassword = () => {
    Alert.alert(
      'Lupa Kata Sandi',
      'Tautan pemulihan kata sandi akan dikirimkan ke alamat email akun Anda.',
      [{ text: 'Mengerti' }]
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 24) + 28,
            paddingBottom: Math.max(insets.bottom, 20) + 24,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Minimalist Brand Header */}
        <View style={styles.heroSection}>
          <View style={styles.brandMarkBox}>
            <MaterialCommunityIcons
              name="sprout"
              size={22}
              color={ThemeColors.primary}
            />
          </View>
          <Text style={styles.headline}>Selamat datang kembali</Text>
          <Text style={styles.subheadline}>
            Masuk untuk melanjutkan catatan lahan dan panen Anda.
          </Text>
        </View>

        {/* Error Alert */}
        {errorMessage ? (
          <View style={styles.errorContainer} accessibilityRole="alert">
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={18}
              color={ThemeColors.loss}
            />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        {/* Form Fields */}
        <View style={styles.formSection}>
          <FormInput
            label="Email"
            placeholder="nama@contoh.com"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (errorMessage) setErrorMessage(null);
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            editable={!isSubmitting}
            leftIcon={
              <MaterialCommunityIcons
                name="email-outline"
                size={19}
                color={ThemeColors.textMuted}
              />
            }
          />

          <FormInput
            label="Kata sandi"
            placeholder="Masukkan kata sandi"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (errorMessage) setErrorMessage(null);
            }}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!isSubmitting}
            leftIcon={
              <MaterialCommunityIcons
                name="lock-outline"
                size={19}
                color={ThemeColors.textMuted}
              />
            }
            rightElement={
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <MaterialCommunityIcons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color={ThemeColors.textMuted}
                />
              </TouchableOpacity>
            }
          />

          <View style={styles.rememberForgotRow}>
            <TouchableOpacity
              style={styles.rememberLeft}
              onPress={() => setRememberMe(!rememberMe)}
              activeOpacity={0.8}
            >
              <View
                style={[
                  styles.checkboxBox,
                  rememberMe && styles.checkboxBoxChecked,
                ]}
              >
                {rememberMe && (
                  <MaterialCommunityIcons name="check" size={12} color="#FFFFFF" />
                )}
              </View>
              <Text style={styles.rememberText}>Ingat saya</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleForgotPassword}
              activeOpacity={0.75}
            >
              <Text style={styles.forgotText}>Lupa kata sandi?</Text>
            </TouchableOpacity>
          </View>

          <PrimaryButton
            title="Masuk"
            onPress={handleLogin}
            loading={isSubmitting}
          />
        </View>

        {/* Quiet Divider & Biometric Button */}
        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>atau</Text>
          <View style={styles.dividerLine} />
        </View>

        <SecondaryButton
          title="Masuk dengan Biometrik"
          outlined
          onPress={handleBiometricPrompt}
          leftIcon={
            <MaterialCommunityIcons
              name="fingerprint"
              size={19}
              color={ThemeColors.primary}
            />
          }
        />

        {/* Register Footer */}
        <View style={styles.registerFooter}>
          <Text style={styles.registerPrompt}>Belum punya akun?</Text>
          <TouchableOpacity
            onPress={() => router.push('/(auth)/register')}
            activeOpacity={0.75}
          >
            <Text style={styles.registerLinkText}>Daftar sekarang</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: Spacing.margin,
    flexGrow: 1,
  },
  heroSection: {
    marginBottom: 28,
  },
  brandMarkBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: ThemeColors.surfaceSageLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  headline: {
    fontSize: 26,
    fontWeight: '700',
    color: ThemeColors.text,
    letterSpacing: -0.5,
  },
  subheadline: {
    fontSize: 14.5,
    color: ThemeColors.textSecondary,
    lineHeight: 21,
    marginTop: 6,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: Radius.md,
    padding: 12,
    gap: 8,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: ThemeColors.loss,
    fontWeight: '500',
  },
  formSection: {
    marginBottom: 4,
  },
  rememberForgotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: -2,
    marginBottom: 20,
  },
  rememberLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkboxBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  rememberText: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '500',
  },
  forgotText: {
    fontSize: 13,
    color: ThemeColors.primary,
    fontWeight: '600',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: ThemeColors.border,
  },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 12.5,
    color: ThemeColors.textMuted,
    fontWeight: '500',
  },
  registerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 28,
  },
  registerPrompt: {
    fontSize: 14,
    color: ThemeColors.textSecondary,
  },
  registerLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: ThemeColors.primary,
  },
});
