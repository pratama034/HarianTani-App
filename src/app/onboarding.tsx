import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, Radius, Spacing } from '../constants/theme';
import { PrimaryButton } from '../components/PrimaryButton';
import { SecondaryButton } from '../components/SecondaryButton';
import { setCompletedOnboarding } from '../services/authStorage';

const FEATURES: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  desc: string;
}[] = [
  {
    icon: 'sprout-outline',
    title: 'Pantau tiap petak lahan',
    desc: 'Lihat umur tanaman dan perkiraan waktu panen dengan jelas.',
  },
  {
    icon: 'calendar-check-outline',
    title: 'Jadwal perawatan rapi',
    desc: 'Catat dan tandai pemupukan, penyiraman, atau penyemprotan harian.',
  },
  {
    icon: 'calculator-variant-outline',
    title: 'Hitung kas dan hasil panen',
    desc: 'Rekap biaya operasional dan penjualan panen dalam satu tempat.',
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handleFinishOnboarding = async (
    targetRoute: '/(auth)/login' | '/(auth)/register'
  ) => {
    await setCompletedOnboarding();
    router.replace(targetRoute);
  };

  return (
    <View style={styles.screenContainer}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 20) + 12,
            paddingBottom: Math.max(insets.bottom, 20) + 20,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Brand Row */}
        <View style={styles.topHeader}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <MaterialCommunityIcons name="sprout" size={16} color="#FFFFFF" />
            </View>
            <Text style={styles.brandTitle}>HarianTani</Text>
          </View>

          <TouchableOpacity
            onPress={() => handleFinishOnboarding('/(auth)/login')}
            accessibilityLabel="Lewati pengenalan"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.skipButtonText}>Lewati</Text>
          </TouchableOpacity>
        </View>

        {/* Calm Visual Card */}
        <View style={styles.heroCard}>
          <View style={styles.flowRow}>
            <View style={styles.flowStep}>
              <View style={[styles.flowIconBox, styles.flowIconActive]}>
                <MaterialCommunityIcons name="sprout" size={18} color="#FFFFFF" />
              </View>
              <Text style={styles.flowStepText}>Tanam</Text>
            </View>

            <View style={styles.flowLine} />

            <View style={styles.flowStep}>
              <View style={styles.flowIconBox}>
                <MaterialCommunityIcons
                  name="water-outline"
                  size={18}
                  color={ThemeColors.primary}
                />
              </View>
              <Text style={styles.flowStepText}>Rawat</Text>
            </View>

            <View style={styles.flowLine} />

            <View style={styles.flowStep}>
              <View style={styles.flowIconBox}>
                <MaterialCommunityIcons
                  name="basket-outline"
                  size={18}
                  color={ThemeColors.primary}
                />
              </View>
              <Text style={styles.flowStepText}>Panen</Text>
            </View>
          </View>

          <View style={styles.heroSummaryRow}>
            <View>
              <Text style={styles.heroSummaryLabel}>Contoh Siklus Lahan</Text>
              <Text style={styles.heroSummaryValue}>
                Padi Ciherang • Hari ke-38
              </Text>
            </View>
            <View style={styles.heroStatusPill}>
              <Text style={styles.heroStatusText}>Terpantau</Text>
            </View>
          </View>
        </View>

        {/* Headline */}
        <View style={styles.headlineSection}>
          <Text style={styles.mainTitle}>
            Kelola lahan dan hasil panen tanpa ribet.
          </Text>
          <Text style={styles.mainDescription}>
            Catat kegiatan sawah harian, pantau pengeluaran pupuk dan upah,
            lalu lihat estimasi laba bersih setiap musim tanam.
          </Text>
        </View>

        {/* Clean Feature Rows */}
        <View style={styles.featuresList}>
          {FEATURES.map((item) => (
            <View key={item.title} style={styles.featureRow}>
              <View style={styles.featureIconBox}>
                <MaterialCommunityIcons
                  name={item.icon}
                  size={19}
                  color={ThemeColors.primary}
                />
              </View>
              <View style={styles.featureTextCol}>
                <Text style={styles.featureTitle}>{item.title}</Text>
                <Text style={styles.featureDesc}>{item.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Bottom CTA */}
        <View style={styles.bottomCtaSection}>
          <PrimaryButton
            title="Mulai Sekarang"
            onPress={() => handleFinishOnboarding('/(auth)/register')}
            rightIcon={
              <MaterialCommunityIcons
                name="arrow-right"
                size={18}
                color="#FFFFFF"
              />
            }
          />

          <SecondaryButton
            title="Sudah punya akun? Masuk"
            outlined
            onPress={() => handleFinishOnboarding('/(auth)/login')}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: Spacing.margin,
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandMark: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: ThemeColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: ThemeColors.text,
    letterSpacing: -0.3,
  },
  skipButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: ThemeColors.textSecondary,
  },
  heroCard: {
    backgroundColor: ThemeColors.surfaceSageLight,
    borderRadius: Radius.xl,
    padding: 18,
    marginBottom: 24,
    gap: 16,
  },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  flowStep: {
    alignItems: 'center',
    gap: 6,
  },
  flowIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flowIconActive: {
    backgroundColor: ThemeColors.primary,
  },
  flowStepText: {
    fontSize: 12,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  flowLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: '#C6E3D1',
    marginHorizontal: 8,
    marginBottom: 18,
  },
  heroSummaryRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.md,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroSummaryLabel: {
    fontSize: 11.5,
    color: ThemeColors.textSecondary,
    fontWeight: '500',
  },
  heroSummaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: ThemeColors.text,
    marginTop: 2,
  },
  heroStatusPill: {
    backgroundColor: ThemeColors.surfaceSageLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  heroStatusText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: ThemeColors.primary,
  },
  headlineSection: {
    marginBottom: 22,
  },
  mainTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: ThemeColors.text,
    lineHeight: 33,
    letterSpacing: -0.5,
  },
  mainDescription: {
    fontSize: 14.5,
    color: ThemeColors.textSecondary,
    lineHeight: 22,
    marginTop: 10,
  },
  featuresList: {
    gap: 16,
    marginBottom: 28,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  featureIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: ThemeColors.surfaceSageLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  featureTextCol: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  featureDesc: {
    fontSize: 13,
    color: ThemeColors.textSecondary,
    lineHeight: 19,
    marginTop: 2,
  },
  bottomCtaSection: {
    gap: 10,
  },
});
