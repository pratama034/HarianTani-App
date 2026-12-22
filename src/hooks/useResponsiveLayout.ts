import { useWindowDimensions } from 'react-native';

export interface ResponsiveLayout {
  width: number;
  height: number;
  isCompact: boolean;
  isPhone: boolean;
  isTablet: boolean;
  contentMaxWidth: number | undefined;
}

/**
 * Hook utilitas responsif berbasis useWindowDimensions() (Week 14 — Responsive UI).
 * Bereaksi secara dinamis terhadap perubahan ukuran layar, split-screen, dan tablet.
 */
export function useResponsiveLayout(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();
  const isCompact = width < 380;
  const isTablet = width >= 768;
  const isPhone = !isTablet;

  return {
    width,
    height,
    isCompact,
    isPhone,
    isTablet,
    contentMaxWidth: isTablet ? 720 : undefined,
  };
}
