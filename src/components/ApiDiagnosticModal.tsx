import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Radius, Shadows, Spacing, ThemeColors } from '../constants/theme';
import { ApiStatus, SimulationScenario } from '../context/AppContext';

export interface ApiDiagnosticModalProps {
  visible: boolean;
  apiStatus: ApiStatus;
  statusCode: number | null;
  onClose: () => void;
  onSelectScenario: (scenario: SimulationScenario) => void;
  onOpenPerformancePanel?: () => void;
}

/**
 * Modal Panel Diagnostik & Penguji Kondisi API (Sprint 04 & Sprint 05 Demo)
 * Dipisahkan dari TabLayout (Week 13 - Component Separation) agar buka/tutup modal
 * tidak memicu re-render seluruh navigator Tabs.
 */
function ApiDiagnosticModalInner({
  visible,
  apiStatus,
  statusCode,
  onClose,
  onSelectScenario,
  onOpenPerformancePanel,
}: ApiDiagnosticModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalScrollContent}
            bounces={false}
          >
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalTitleRow}>
                <MaterialCommunityIcons
                  name="shield-sync"
                  size={22}
                  color={ThemeColors.primaryContainer}
                />
                <Text style={styles.modalTitle}>Status & Uji REST API</Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Tutup Panel"
              >
                <MaterialCommunityIcons
                  name="close"
                  size={22}
                  color={ThemeColors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.statusSummaryBox}>
              <Text style={styles.statusSummaryLabel}>Status Saat Ini:</Text>
              <Text style={styles.statusSummaryValue}>
                {apiStatus === 'success' &&
                  '200 OK — Cloud REST API Active (JWT Protected)'}
                {apiStatus === 'idle' && '200 OK — Sinkronisasi Aktif'}
                {apiStatus === 'loading' &&
                  'Loading — Sedang menghubungi server...'}
                {apiStatus === 'offline' &&
                  'Offline — Tidak ada koneksi internet'}
                {apiStatus === 'timeout' &&
                  '408 Timeout — Waktu permintaan habis'}
                {apiStatus === 'error' &&
                  `HTTP ${statusCode || 500} Error — Kegagalan respons server`}
              </Text>
              <Text style={styles.statusSecurityNote}>
                • Keamanan Pekan 5: JWT Bearer Token + SecureStore + 401
                Auto-Logout{'\n'}• Keandalan Pekan 6: Timeout 12s
                AbortController + Klasifikasi 2xx/4xx/5xx & Offline{'\n'}•
                Performa Pekan 13: AbortSignal cleanup + Context Memoization +
                FlatList Virtualization
              </Text>
            </View>

            {onOpenPerformancePanel ? (
              <TouchableOpacity
                style={styles.perfShortcutBtn}
                onPress={() => {
                  onClose();
                  onOpenPerformancePanel();
                }}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons
                  name="speedometer"
                  size={18}
                  color={ThemeColors.primary}
                />
                <View style={styles.scenarioTextCol}>
                  <Text style={styles.perfShortcutTitle}>
                    Buka Monitor Performa & Memori (Week 13)
                  </Text>
                  <Text style={styles.scenarioBtnDesc}>
                    Pantau FPS, CPU, RAM, Render Count & perbandingan Before/After
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={18}
                  color={ThemeColors.primary}
                />
              </TouchableOpacity>
            ) : null}

            <Text style={styles.simulatorSectionTitle}>
              Simulator Kondisi Jaringan (Demo Pekan 6):
            </Text>

            <TouchableOpacity
              style={[
                styles.scenarioBtn,
                (apiStatus === 'success' || apiStatus === 'idle') &&
                  styles.scenarioBtnActive,
              ]}
              onPress={() => onSelectScenario('normal')}
            >
              <MaterialCommunityIcons
                name="check-circle"
                size={18}
                color={ThemeColors.primary}
              />
              <View style={styles.scenarioTextCol}>
                <Text style={styles.scenarioBtnTitle}>
                  1. Normal / Live API (200 OK)
                </Text>
                <Text style={styles.scenarioBtnDesc}>
                  Hubungkan kembali ke server Supabase REST API normal
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.scenarioBtn,
                apiStatus === 'offline' && styles.scenarioBtnActive,
              ]}
              onPress={() => onSelectScenario('offline')}
            >
              <MaterialCommunityIcons
                name="wifi-off"
                size={18}
                color={ThemeColors.error}
              />
              <View style={styles.scenarioTextCol}>
                <Text style={styles.scenarioBtnTitle}>
                  2. Simulasi Offline (Tidak Ada Internet)
                </Text>
                <Text style={styles.scenarioBtnDesc}>
                  Uji tampilan Offline State & tombol Retry ketika jaringan
                  terputus
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.scenarioBtn,
                apiStatus === 'timeout' && styles.scenarioBtnActive,
              ]}
              onPress={() => onSelectScenario('timeout')}
            >
              <MaterialCommunityIcons
                name="clock-alert-outline"
                size={18}
                color={ThemeColors.warning}
              />
              <View style={styles.scenarioTextCol}>
                <Text style={styles.scenarioBtnTitle}>
                  3. Simulasi Request Timeout (408)
                </Text>
                <Text style={styles.scenarioBtnDesc}>
                  Uji penanganan saat server terlalu lama merespons
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.scenarioBtn,
                apiStatus === 'error' &&
                  statusCode === 404 &&
                  styles.scenarioBtnActive,
              ]}
              onPress={() => onSelectScenario('http_404')}
            >
              <MaterialCommunityIcons
                name="file-search-outline"
                size={18}
                color={ThemeColors.warning}
              />
              <View style={styles.scenarioTextCol}>
                <Text style={styles.scenarioBtnTitle}>
                  4. Simulasi Client Error (404 Not Found)
                </Text>
                <Text style={styles.scenarioBtnDesc}>
                  Uji respons HTTP 4xx ketika endpoint/data tidak ditemukan
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.scenarioBtn,
                apiStatus === 'error' &&
                  statusCode === 500 &&
                  styles.scenarioBtnActive,
              ]}
              onPress={() => onSelectScenario('http_500')}
            >
              <MaterialCommunityIcons
                name="server-network-off"
                size={18}
                color={ThemeColors.error}
              />
              <View style={styles.scenarioTextCol}>
                <Text style={styles.scenarioBtnTitle}>
                  5. Simulasi Server Error (500 Internal)
                </Text>
                <Text style={styles.scenarioBtnDesc}>
                  Uji respons HTTP 5xx ketika server mengalami gangguan
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={styles.closeModalBtn} onPress={onClose}>
              <Text style={styles.closeModalBtnText}>Tutup Panel</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export const ApiDiagnosticModal = React.memo(ApiDiagnosticModalInner);

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.card,
    padding: Spacing.md + 2,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    ...Shadows.card,
  },
  modalScrollContent: {
    paddingBottom: 4,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  statusSummaryBox: {
    backgroundColor: ThemeColors.surfaceSageLight,
    borderRadius: Radius.md,
    padding: Spacing.sm + 4,
    borderWidth: 1,
    borderColor: ThemeColors.border,
    marginBottom: Spacing.sm + 4,
  },
  statusSummaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: ThemeColors.textSecondary,
    textTransform: 'uppercase',
  },
  statusSummaryValue: {
    fontSize: 13,
    fontWeight: '700',
    color: ThemeColors.text,
    marginTop: 2,
    marginBottom: 6,
  },
  statusSecurityNote: {
    fontSize: 11.5,
    color: ThemeColors.textSecondary,
    lineHeight: 17,
  },
  perfShortcutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: ThemeColors.primaryFixedDim,
    backgroundColor: ThemeColors.surfaceSageLight,
    marginBottom: Spacing.md,
    gap: 10,
  },
  perfShortcutTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: ThemeColors.primaryDark,
  },
  simulatorSectionTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: ThemeColors.text,
    marginBottom: Spacing.xs,
  },
  scenarioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: ThemeColors.border,
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
    gap: 10,
  },
  scenarioBtnActive: {
    borderColor: ThemeColors.primary,
    backgroundColor: ThemeColors.surfaceSageLight,
  },
  scenarioTextCol: {
    flex: 1,
  },
  scenarioBtnTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  scenarioBtnDesc: {
    fontSize: 11.5,
    color: ThemeColors.textSecondary,
    marginTop: 1,
  },
  closeModalBtn: {
    marginTop: Spacing.xs,
    backgroundColor: ThemeColors.primaryContainer,
    paddingVertical: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  closeModalBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
