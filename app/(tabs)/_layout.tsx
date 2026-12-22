import { MaterialIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useCallback, useState } from "react";
import {
    Alert,
    ColorValue,
    Linking,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

import { HapticTab } from "@/components/haptic-tab";
import { Colors } from "@/constants/theme";
import { useAppTheme } from "@/contexts/ThemeContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { getSupabaseClient } from "../../supabaseClient";

export default function TabLayout() {
  const systemTheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { darkMode, setDarkMode } = useAppTheme();
  const theme = darkMode ? 'dark' : systemTheme;
  const [menuVisible, setMenuVisible] = useState(false);

  const openExternalLink = useCallback(async (url: string) => {
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        Alert.alert("Unable to open link", "This link could not be opened on this device.");
      }
    } catch (error) {
      console.warn("Open external link failed", error);
      Alert.alert("Unable to open link", "Please try again later.");
    }
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      const { error } = await getSupabaseClient().auth.signOut();
      if (error) throw error;
    } catch {
      Alert.alert("Error", "Failed to logout");
    }
  }, []);

  const handleAboutUs = useCallback(() => {
    setMenuVisible(false);
    setTimeout(() => {
      Alert.alert(
        "About us",
        "Harmony Psychology Help is a wellness and relationship support app designed to help people manage emotions, improve communication, and build healthier connections.\n\nSikio Chart is a supportive platform that combines emotional guidance, journaling, self-reflection, and trusted advice to help users feel understood, more grounded, and better prepared for everyday life.\n\nContact us: 0786267724",
        [{ text: "OK", style: "default" }],
      );
    }, 150);
  }, []);

  const headerRight = useCallback(
    () => (
      <View style={styles.headerMenuWrapper}>
        <TouchableOpacity onPress={() => setMenuVisible((value) => !value)} style={{ marginRight: 15 }}>
          <MaterialIcons
            name="more-vert"
            size={24}
            color={Colors[theme].tint}
          />
        </TouchableOpacity>

        {menuVisible && (
          <View style={[styles.menuContainer, { backgroundColor: Colors[theme].background }]}>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                setDarkMode(!darkMode);
                setMenuVisible(false);
              }}
            >
              <View style={styles.menuRow}>
                <MaterialIcons name={darkMode ? "wb-sunny" : "dark-mode"} size={18} color={Colors[theme].tint} />
                <Text style={[styles.menuText, { color: Colors[theme].text }]}>
                  {darkMode ? "Light mode" : "Dark mode"}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                openExternalLink("https://sikio-chart.netlify.app/");
                setMenuVisible(false);
              }}
            >
              <View style={styles.menuRow}>
                <MaterialIcons name="language" size={18} color={Colors[theme].tint} />
                <Text style={[styles.menuText, { color: Colors[theme].text }]}>Sikio Chart</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                openExternalLink(
                  "https://sikio-chart.netlify.app/privacy-policy/",
                );
                setMenuVisible(false);
              }}
            >
              <View style={styles.menuRow}>
                <MaterialIcons name="privacy-tip" size={18} color={Colors[theme].tint} />
                <Text style={[styles.menuText, { color: Colors[theme].text }]}>Privacy policy</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={handleAboutUs}
            >
              <View style={styles.menuRow}>
                <MaterialIcons name="info" size={18} color={Colors[theme].tint} />
                <Text style={[styles.menuText, { color: Colors[theme].text }]}>About us</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={async () => {
                try {
                  const StoreReview = await import("expo-store-review");
                  const isAvailable = await StoreReview.isAvailableAsync();
                  if (isAvailable) {
                    await StoreReview.requestReview();
                  } else {
                    openExternalLink("https://play.google.com/store");
                  }
                } catch (error) {
                  console.warn("Rate app review failed", error);
                  openExternalLink("https://play.google.com/store");
                }
                setMenuVisible(false);
              }}
            >
              <View style={styles.menuRow}>
                <MaterialIcons name="star-rate" size={18} color={Colors[theme].tint} />
                <Text style={[styles.menuText, { color: Colors[theme].text }]}>Rate app</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                handleLogout();
                setMenuVisible(false);
              }}
            >
              <View style={styles.menuRow}>
                <MaterialIcons name="logout" size={18} color={Colors[theme].tint} />
                <Text style={[styles.menuText, { color: Colors[theme].text }]}>Logout</Text>
              </View>
            </TouchableOpacity>
          </View>
        )}
      </View>
    ),
    [darkMode, handleAboutUs, handleLogout, menuVisible, openExternalLink, setDarkMode, theme],
  );

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[theme].tint,
        tabBarInactiveTintColor: Colors[theme].tabIconDefault,
        headerShown: true,
        headerStyle: {
          backgroundColor: Colors[theme].background,
        },
        headerTintColor: Colors[theme].text,
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor: Colors[theme].background,
        },
        tabBarShowLabel: true,
        tabBarItemStyle: {
          flex: 1,
          minWidth: 0,
        },
        tabBarLabelStyle: {
          fontSize: 11,
        },
        headerRight,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color }: { color: ColorValue }) => (
            <MaterialIcons name="home" size={28} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: "Chat",
          tabBarIcon: ({ color }: { color: ColorValue }) => (
            <MaterialIcons name="chat" size={28} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="advice"
        options={{
          title: "Advice",
          tabBarIcon: ({ color }: { color: ColorValue }) => (
            <MaterialIcons name="help-outline" size={28} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="journal"
        options={{
          title: "Journal",
          tabBarIcon: ({ color }: { color: ColorValue }) => (
            <MaterialIcons name="edit" size={28} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }: { color: ColorValue }) => (
            <MaterialIcons name="person" size={28} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerMenuWrapper: {
    position: "relative",
    justifyContent: "center",
  },
  menuContainer: {
    position: "absolute",
    right: 10,
    top: 34,
    width: 200,
    borderRadius: 14,
    paddingVertical: 8,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.35)",
  },
  menuItem: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  menuText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
