import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";

import { AuthScreen } from "@/components/auth-screen";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ThemeProvider, useAppTheme } from "@/contexts/ThemeContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { ActivityIndicator, View } from "react-native";

function AppContent() {
  const {
    user,
    profile,
    loading,
    passwordRecovery,
    clearPasswordRecovery,
  } = useAuth();
  const { darkMode } = useAppTheme();
  const colorScheme = useColorScheme();
  const activeScheme = darkMode ? "dark" : colorScheme;

  if (passwordRecovery) {
    return (
      <AuthScreen
        key="password-recovery"
        passwordRecovery
        onPasswordRecoveryComplete={clearPasswordRecovery}
      />
    );
  }

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!user) {
    return <AuthScreen key="login" />;
  }

  if (!profile?.profileComplete) {
    const initialProfile = profile ?? {
      uid: user.id,
      email: user.email,
      name:
        typeof user.user_metadata?.name === "string"
          ? user.user_metadata.name
          : "",
    };
    return (
      <AuthScreen
        key={`profile-${user.id}`}
        initialMode="profile"
        initialProfile={initialProfile}
      />
    );
  }

  return (
    <>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="modal"
          options={{ presentation: "modal", title: "Modal" }}
        />
      </Stack>
      <StatusBar style={activeScheme === "dark" ? "light" : "dark"} />
    </>
  );
}

export const unstable_settings = {
  anchor: "(tabs)",
};

export default function RootLayout() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </AuthProvider>
  );
}
