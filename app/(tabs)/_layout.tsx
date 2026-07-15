import { MaterialIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useCallback } from "react";
import { Alert, ColorValue, TouchableOpacity } from "react-native";

import { HapticTab } from "@/components/haptic-tab";
import { Colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { signOut } from "firebase/auth";
import { auth } from "../../firebaseConfig";

export default function TabLayout() {
  const theme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { user } = useAuth();

  const handleLogout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch (error) {
      Alert.alert("Error", "Failed to logout");
    }
  }, []);

  const headerRight = useCallback(
    () => (
      <TouchableOpacity onPress={handleLogout} style={{ marginRight: 15 }}>
        <MaterialIcons
          name="logout"
          size={24}
          color={Colors[theme].tint}
        />
      </TouchableOpacity>
    ),
    [handleLogout, theme],
  );

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[theme].tint,
        headerShown: false,
        tabBarButton: HapticTab,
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
