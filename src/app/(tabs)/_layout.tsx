import React, { useCallback, useState } from 'react';
import { Tabs, Redirect, useRouter, type Href } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, Radius, Shadows } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useAppContext, SimulationScenario } from '../../context/AppContext';
import { usePreferences } from '../../context/PreferencesContext';
import { ApiDiagnosticModal } from '../../components/ApiDiagnosticModal';
import {
  View,
  TouchableOpacity,
  Alert,
  Platform,
  ActivityIndicator,
  StyleSheet,
  Text,
} from 'react-native';

type FloatingTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

const TAB_ICON_MAP: Record<string, { active: IconName; inactive: IconName }> = {
  index: { active: 'home', inactive: 'home-outline' },
  lahan: { active: 'map', inactive: 'map-outline' },
  jadwal: { active: 'calendar-month', inactive: 'calendar-month-outline' },
  jurnal: { active: 'receipt-text', inactive: 'receipt-text-outline' },
  panen: { active: 'sprout', inactive: 'sprout-outline' },
};

const TAB_LABEL_MAP: Record<string, string> = {
  index: 'Beranda',
  lahan: 'Lahan',
  jadwal: 'Jadwal',
  jurnal: 'Jurnal',
  panen: 'Panen',
};

function FloatingPillTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: FloatingTabBarProps) {
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.floatingBarWrapper,
        { bottom: Math.max(insets.bottom, 14) },
      ]}
    >
      <View style={styles.floatingBar} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const label =
            typeof options.title === 'string'
              ? options.title
              : TAB_LABEL_MAP[route.name] ?? route.name;

          const icons = TAB_ICON_MAP[route.name] ?? {
            active: 'circle',
            inactive: 'circle-outline',
          };

          const handlePress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const handleLongPress = () => {
            emitter.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          if (isFocused) {
            return (
              <TouchableOpacity
                key={route.key}
                style={styles.activeTabPill}
                onPress={handlePress}
                onLongPress={handleLongPress}
                activeOpacity={0.88}
                accessibilityRole="tab"
                accessibilityState={{ selected: true }}
                accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                testID={options.tabBarButtonTestID}
              >
                <MaterialCommunityIcons
                  name={icons.active}
                  size={20}
                  color={ThemeColors.onPrimary}
                />
                <Text style={styles.activeTabLabel} numberOfLines={1}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          }

          return (
            <TouchableOpacity
              key={route.key}
              style={styles.inactiveTabButton}
              onPress={handlePress}
              onLongPress={handleLongPress}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected: false }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              testID={options.tabBarButtonTestID}
            >
              <MaterialCommunityIcons
                name={icons.inactive}
                size={22}
                color={ThemeColors.tabBarInactive}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { displayName } = usePreferences();
  const { apiStatus, statusCode, simulateApiCondition } = useAppContext();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [isDiagnosticOpen, setIsDiagnosticOpen] = useState(false);

  const activeDisplayName = displayName.trim() || user?.name || 'Petani';
  const avatarInitials =
    activeDisplayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() || '')
      .join('') || 'PT';

  const handleCloseDiagnostic = useCallback(() => {
    setIsDiagnosticOpen(false);
  }, []);

  const handleOpenPerformancePanel = useCallback(() => {
    router.push('/profil' as Href);
  }, [router]);

  const handleSelectScenario = useCallback(
    (scenario: SimulationScenario) => {
      setIsDiagnosticOpen(false);
      void simulateApiCondition(scenario);
    },
    [simulateApiCondition]
  );

  const handleNotificationPress = useCallback(() => {
    Alert.alert(
      'Ringkasan Hari Ini',
      '• Seluruh petak lahan terpantau normal\n• Cuaca cerah berawan 28°C\n• Cek jadwal perawatan di tab Jadwal',
      [{ text: 'Mengerti', style: 'default' }]
    );
  }, []);

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={ThemeColors.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  const hasNetworkWarning =
    apiStatus === 'offline' || apiStatus === 'timeout' || apiStatus === 'error';

  const warningLabel =
    apiStatus === 'offline'
      ? 'Offline'
      : apiStatus === 'timeout'
        ? 'Timeout'
        : 'Gangguan';

  const renderBrandHeader = () => (
    <View style={styles.brandHeaderRow}>
      <View style={styles.brandIconBox}>
        <MaterialCommunityIcons name="sprout" size={16} color="#FFFFFF" />
      </View>
      <Text style={styles.brandTitle}>HarianTani</Text>
    </View>
  );

  const renderSectionTitle = (label: string) => (
    <Text style={styles.sectionHeaderTitle}>{label}</Text>
  );

  return (
    <>
      <StatusBar style="dark" />

      <ApiDiagnosticModal
        visible={isDiagnosticOpen}
        apiStatus={apiStatus}
        statusCode={statusCode}
        onClose={handleCloseDiagnostic}
        onSelectScenario={handleSelectScenario}
        onOpenPerformancePanel={handleOpenPerformancePanel}
      />

      <Tabs
        tabBar={(props) => <FloatingPillTabBar {...props} />}
        screenOptions={{
          sceneStyle: { backgroundColor: ThemeColors.background },
          headerStyle: [
            styles.header,
            insets.top > 0 && {
              height: Platform.select({
                ios: 48 + insets.top,
                android: 54 + insets.top,
                default: 60,
              }),
            },
          ],
          headerShadowVisible: false,
          headerRight: () => (
            <View style={styles.headerRightContainer}>
              {hasNetworkWarning && (
                <TouchableOpacity
                  style={styles.warningPill}
                  onPress={() => setIsDiagnosticOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Status jaringan bermasalah, ketuk untuk periksa"
                >
                  <MaterialCommunityIcons
                    name={apiStatus === 'offline' ? 'wifi-off' : 'alert-circle-outline'}
                    size={13}
                    color={ThemeColors.warning}
                  />
                  <Text style={styles.warningPillText}>{warningLabel}</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.headerIconBtn}
                onPress={handleNotificationPress}
                accessibilityRole="button"
                accessibilityLabel="Notifikasi"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <MaterialCommunityIcons
                  name="bell-outline"
                  size={21}
                  color="#374151"
                />
                <View style={styles.notificationDot} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.avatarButton}
                onPress={() => router.push('/profil' as Href)}
                accessibilityRole="button"
                accessibilityLabel="Profil dan Pengaturan"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.avatarText}>{avatarInitials}</Text>
              </TouchableOpacity>
            </View>
          ),
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Beranda',
            headerShown: false,
            headerTitle: renderBrandHeader,
          }}
        />
        <Tabs.Screen
          name="lahan"
          options={{
            title: 'Lahan',
            headerShown: false,
            headerTitle: () => renderSectionTitle('Lahan'),
          }}
        />
        <Tabs.Screen
          name="jadwal"
          options={{
            title: 'Jadwal',
            headerTitle: () => renderSectionTitle('Jadwal'),
          }}
        />
        <Tabs.Screen
          name="jurnal"
          options={{
            title: 'Jurnal',
            headerTitle: () => renderSectionTitle('Jurnal'),
          }}
        />
        <Tabs.Screen
          name="panen"
          options={{
            title: 'Panen',
            headerTitle: () => renderSectionTitle('Panen'),
          }}
        />
      </Tabs>
    </>
  );
}

const styles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: ThemeColors.background,
  },
  header: {
    backgroundColor: ThemeColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: ThemeColors.outline,
    height: Platform.OS === 'ios' ? 96 : 60,
  },
  brandHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandIconBox: {
    width: 28,
    height: 28,
    borderRadius: Radius.sm,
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
  sectionHeaderTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: ThemeColors.text,
    letterSpacing: -0.3,
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    gap: 10,
  },
  warningPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ThemeColors.warningContainer,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  warningPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: ThemeColors.onWarningContainer,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notificationDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ThemeColors.primary,
  },
  avatarButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: ThemeColors.surfaceSage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 12,
    fontWeight: '700',
    color: ThemeColors.primary,
  },
  // Floating Pill Bottom Tab Bar (DESIGN_V2.md)
  floatingBarWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  floatingBar: {
    width: '100%',
    maxWidth: 420,
    height: 64,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    ...Shadows.floatingTabBar,
  },
  activeTabPill: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  activeTabLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: ThemeColors.onPrimary,
    letterSpacing: 0.1,
  },
  inactiveTabButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
