import AsyncStorage from "@react-native-async-storage/async-storage";
import { User } from "@supabase/supabase-js";
import React, { createContext, useContext, useEffect, useState } from "react";
import { getSupabaseClient, isSupabaseConfigured } from "../supabaseClient";

interface UserProfile {
  uid: string;
  email?: string | null;
  name?: string;
  photoUrl?: string | null;
  photoPath?: string | null;
  favourite?: string[];
  image?: string | null;
  countryCode?: string | null;
  identity?: string;
  age?: number;
  interest?: string;
  profileComplete?: boolean;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  passwordRecovery: boolean;
  clearPasswordRecovery: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  passwordRecovery: false,
  clearPasswordRecovery: () => {},
});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

const APP_VERSION = "1.2.2"; // Keep this aligned with the released app version

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    const checkVersionAndAuth = async () => {
      try {
        const storedVersion = await AsyncStorage.getItem("app_version");
        if (!storedVersion) {
          await AsyncStorage.setItem("app_version", APP_VERSION);
          return;
        }

        if (storedVersion !== APP_VERSION) {
          await AsyncStorage.setItem("app_version", APP_VERSION);
        }
      } catch (error) {
        console.error("Error checking app version:", error);
      }
    };

    void checkVersionAndAuth();

    const supabase = getSupabaseClient();
    let active = true;
    const loadProfile = async (authUser: User | null) => {
      if (!authUser) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setUser(authUser);
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", authUser.id)
          .maybeSingle();
        if (error) throw error;
        if (!active) return;
        let photoUrl: string | null = null;
        if (data?.photo_url) {
          const { data: signedPhoto, error: photoError } = await supabase.storage
            .from("profile-photos")
            .createSignedUrl(data.photo_url, 24 * 60 * 60);
          if (photoError) throw photoError;
          photoUrl = signedPhoto.signedUrl;
        }
        setProfile(
          data
            ? {
                uid: data.id,
                email: data.email,
                name: data.name,
                photoUrl,
                photoPath: data.photo_url,
                favourite: data.favourite,
                image: photoUrl,
                countryCode: data.country_code,
                identity: data.identity,
                age: data.age,
                interest: data.interest,
                profileComplete: data.profile_complete,
              }
            : null,
        );
      } catch (error) {
        console.error("Error loading profile:", error);
        if (active) setProfile(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error("Error loading Supabase session:", error);
      return loadProfile(data.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
      if (event === "SIGNED_OUT") setPasswordRecovery(false);
      setLoading(true);
      setTimeout(() => {
        void loadProfile(session?.user ?? null);
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        passwordRecovery,
        clearPasswordRecovery: () => setPasswordRecovery(false),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
