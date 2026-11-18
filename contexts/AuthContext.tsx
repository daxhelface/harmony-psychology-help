import AsyncStorage from "@react-native-async-storage/async-storage";
import {
    onAuthStateChanged,
    updateProfile,
    User
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import React, { createContext, useContext, useEffect, useState } from "react";
import { auth, db } from "../firebaseConfig";

interface UserProfile {
  uid: string;
  email: string;
  name?: string;
  photoUrl?: string | null;
  favourite?: string[];
  image?: string | null;
  identity?: string;
  age?: number;
  interest?: string;
  profileComplete?: boolean;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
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

    checkVersionAndAuth();

    const unsubscribe = onAuthStateChanged(auth, (authUser) => {
      if (!authUser) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setUser(authUser);
      (async () => {
        try {
          const userDoc = await getDoc(doc(db, "users", authUser.uid));
          if (userDoc.exists()) {
            const data = userDoc.data() as UserProfile;
            setProfile(data);
            if (!authUser.photoURL && data.photoUrl) {
              await updateProfile(authUser, {
                displayName: data.name ?? authUser.displayName ?? undefined,
                photoURL: data.photoUrl ?? undefined,
              });
            }
          } else {
            setProfile(null);
          }
        } catch (error) {
          console.error("Error loading profile:", error);
          setProfile(null);
        } finally {
          setLoading(false);
        }
      })();
    });

    return unsubscribe;
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
