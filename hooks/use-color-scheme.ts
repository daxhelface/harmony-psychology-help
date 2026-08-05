import { useAppTheme } from '@/contexts/ThemeContext';

export function useColorScheme() {
  const { darkMode } = useAppTheme();
  return darkMode ? 'dark' : 'light';
}
