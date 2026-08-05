import React, { createContext, useContext, useMemo, useState } from "react";
import { Appearance } from "react-native";

interface ThemeContextValue {
  darkMode: boolean;
  toggleTheme: () => void;
  setDarkMode: (value: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [darkMode, setDarkModeState] = useState<boolean>(
    Appearance.getColorScheme() === "dark",
  );

  const setDarkMode = (value: boolean) => {
    setDarkModeState(value);
    if (typeof Appearance?.setColorScheme === "function") {
      Appearance.setColorScheme(value ? "dark" : "light");
    }
  };

  const toggleTheme = () => {
    setDarkMode(!darkMode);
  };

  const value = useMemo(
    () => ({ darkMode, toggleTheme, setDarkMode }),
    [darkMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useAppTheme must be used within a ThemeProvider");
  }
  return context;
}
