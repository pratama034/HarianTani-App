import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, Radius, Spacing } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { FormInput } from '../../components/FormInput';
import { PrimaryButton } from '../../components/PrimaryButton';

type FarmRole = 'Petani Mandiri' | 'Gapoktan / Kelompok';

export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { register } = useAuth();

  const [selectedRole, setSelectedRole] = useState<FarmRole>('Petani Mandiri');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(true);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateEmail = (inputEmail: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(inputEmail);
  };

  const getPasswordStrength = (pwd: string) => {
    if (pwd.length === 0) {
      return { score: 0, label: '', color: ThemeColors.textMuted };
    }
    if (pwd.length < 6) {
      return { score: 1, label: 'Terlalu pendek', color: ThemeColors.warning };
    }
    if (pwd.length < 9) {
      return { score: 3, label: 'Baik', color: ThemeColors.primary };
    }
    return { score: 4, label: 'Kuat', color: ThemeColors.primary };
  };

  const strength = getPasswordStrength(password);
  const passwordsMatch =
    password.length > 0 &&
    confirmPassword.length > 0 &&
    password === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

  const handleRegister = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      setErrorMessage('Semua bidang formulir wajib diisi.');
      return;
    }

    if (!validateEmail(trimmedEmail)) {
      setErrorMessage('Format email tidak valid.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Kata sandi minimal 6 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    if (!agreedToTerms) {
      setErrorMessage('Harap setujui Ketentuan Penggunaan dan Kebijakan Privasi.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await register(trimmedName, trimmedEmail, password);
      if (res.success) {
        setSuccessMessage('Akun berhasil dibuat. Mengalihkan ke halaman masuk...');
        setTimeout(() => {
          router.replace('/(auth)/login');
        }, 1200);
      } else {
        setErrorMessage(res.error || 'Gagal mendaftar akun.');
      }
    } catch {
      setErrorMessage('Terjadi gangguan sistem saat pendaftaran.');
    } finally {
      setIsSubmitting(false);
    }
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
            paddingTop: Math.max(insets.top, 20) + 12,
            paddingBottom: Math.max(insets.bottom, 20) + 24,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Minimal Back Button */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          accessibilityLabel="Kembali"
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={20}
            color={ThemeColors.text}
          />
        </TouchableOpacity>

        {/* Clean Title */}
        <View style={styles.heroBanner}>
          <Text style={styles.heroTitle}>Buat akun baru</Text>
          <Text style={styles.heroDesc}>
            Mulai catat lahan, jadwal perawatan, dan hasil panen harian Anda.
          </Text>
        </View>

        {/* Segmented Control */}
        <View style={styles.segmentSection}>
          <Text style={styles.segmentLabel}>Tipe usaha tani</Text>
          <View style={styles.segmentTrack}>
            {(['Petani Mandiri', 'Gapoktan / Kelompok'] as const).map((role) => {
              const active = selectedRole === role;
              return (
                <TouchableOpacity
                  key={role}
                  style={[
                    styles.segmentButton,
                    active && styles.segmentButtonActive,
                  ]}
                  onPress={() => setSelectedRole(role)}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[
                      styles.segmentButtonText,
                      active && styles.segmentButtonTextActive,
                    ]}
                  >
                    {role}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Feedback Alerts */}
        {successMessage ? (
          <View style={styles.successContainer} accessibilityRole="alert">
            <MaterialCommunityIcons
              name="check-circle-outline"
              size={18}
              color={ThemeColors.primary}
            />
            <Text style={styles.successText}>{successMessage}</Text>
          </View>
        ) : null}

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
            label="Nama lengkap"
            placeholder="Contoh: Budi Santoso"
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (errorMessage) setErrorMessage(null);
            }}
            autoCapitalize="words"
            editable={!isSubmitting}
            leftIcon={
              <MaterialCommunityIcons
                name="account-outline"
                size={19}
                color={ThemeColors.textMuted}
              />
            }
          />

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

          <View style={styles.passwordHeaderRow}>
            <Text style={styles.fieldLabel}>Kata sandi</Text>
            {strength.label ? (
              <Text style={[styles.strengthLabel, { color: strength.color }]}>
                {strength.label}
              </Text>
            ) : null}
          </View>
          <FormInput
            placeholder="Minimal 6 karakter"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (errorMessage) setErrorMessage(null);
            }}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!isSubmitting}
            containerStyle={{ marginBottom: 8 }}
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

          <View style={styles.strengthMeterRow}>
            {[1, 2, 3, 4].map((barIdx) => (
              <View
                key={barIdx}
                style={[
                  styles.strengthBar,
                  strength.score >= barIdx && {
                    backgroundColor: strength.color,
                  },
                ]}
              />
            ))}
          </View>

          <FormInput
            label="Konfirmasi kata sandi"
            placeholder="Ulangi kata sandi"
            value={confirmPassword}
            onChangeText={(text) => {
              setConfirmPassword(text);
              if (errorMessage) setErrorMessage(null);
            }}
            secureTextEntry={!showConfirmPassword}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!isSubmitting}
            containerStyle={{ marginBottom: 8 }}
            leftIcon={
              <MaterialCommunityIcons
                name="lock-check-outline"
                size={19}
                color={ThemeColors.textMuted}
              />
            }
            rightElement={
              <TouchableOpacity
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <MaterialCommunityIcons
                  name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={19}
                  color={ThemeColors.textMuted}
                />
              </TouchableOpacity>
            }
          />

          {passwordsMatch && (
            <Text style={styles.matchText}>Kata sandi cocok</Text>
          )}
          {passwordsMismatch && (
            <Text style={styles.mismatchText}>Kata sandi belum cocok</Text>
          )}

          {/* Terms Checkbox */}
          <TouchableOpacity
            style={styles.termsRow}
            onPress={() => setAgreedToTerms(!agreedToTerms)}
            activeOpacity={0.85}
          >
            <View
              style={[
                styles.termsCheckbox,
                agreedToTerms && styles.termsCheckboxChecked,
              ]}
            >
              {agreedToTerms && (
                <MaterialCommunityIcons name="check" size={12} color="#FFFFFF" />
              )}
            </View>
            <Text style={styles.termsText}>
              Saya menyetujui Ketentuan Penggunaan dan Kebijakan Privasi
              HarianTani.
            </Text>
          </TouchableOpacity>

          <PrimaryButton
            title="Buat Akun"
            onPress={handleRegister}
            loading={isSubmitting}
          />
        </View>

        <View style={styles.loginFooter}>
          <Text style={styles.loginPrompt}>Sudah punya akun?</Text>
          <TouchableOpacity
            onPress={() => router.replace('/(auth)/login')}
            activeOpacity={0.75}
          >
            <Text style={styles.loginLinkText}>Masuk</Text>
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
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ThemeColors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  heroBanner: {
    marginBottom: 22,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: ThemeColors.text,
    letterSpacing: -0.5,
  },
  heroDesc: {
    fontSize: 14.5,
    color: ThemeColors.textSecondary,
    lineHeight: 21,
    marginTop: 6,
  },
  segmentSection: {
    marginBottom: 20,
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
  },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: ThemeColors.surfaceLow,
    borderRadius: Radius.md,
    padding: 4,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    height: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  segmentButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: ThemeColors.textSecondary,
  },
  segmentButtonTextActive: {
    color: ThemeColors.text,
    fontWeight: '600',
  },
  successContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ThemeColors.surfaceSageLight,
    borderRadius: Radius.md,
    padding: 12,
    gap: 8,
    marginBottom: 14,
  },
  successText: {
    flex: 1,
    fontSize: 13,
    color: ThemeColors.primary,
    fontWeight: '500',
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
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: ThemeColors.loss,
    fontWeight: '500',
  },
  formSection: {
    gap: 2,
  },
  passwordHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
  },
  strengthLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  strengthMeterRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 16,
  },
  strengthBar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: ThemeColors.surfaceHigh,
  },
  matchText: {
    fontSize: 12,
    color: ThemeColors.primary,
    fontWeight: '500',
    marginBottom: 10,
  },
  mismatchText: {
    fontSize: 12,
    color: ThemeColors.loss,
    fontWeight: '500',
    marginBottom: 10,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 6,
    marginBottom: 20,
  },
  termsCheckbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  termsCheckboxChecked: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  termsText: {
    flex: 1,
    fontSize: 12.5,
    color: ThemeColors.textSecondary,
    lineHeight: 18,
  },
  loginFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 24,
  },
  loginPrompt: {
    fontSize: 14,
    color: ThemeColors.textSecondary,
  },
  loginLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: ThemeColors.primary,
  },
});
