import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Picker } from "@react-native-picker/picker";
import * as Linking from "expo-linking";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Button,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

import { getSupabaseClient, isSupabaseConfigured } from "../supabaseClient";
import { COUNTRY_OPTIONS } from "../constants/countries";
import { uploadProfilePhoto } from "../utils/profile-photo";
import { ThemedText } from "./themed-text";

type AuthMode =
  | "login"
  | "signup"
  | "reset"
  | "updatePassword"
  | "passwordUpdated"
  | "signupSuccess"
  | "loginSuccess"
  | "verifyEmail"
  | "profile"
  | "complete";

type IdentityOption = "sporty" | "entrepreneur" | "creative" | "other";

const identityOptions: { value: IdentityOption; label: string }[] = [
  { value: "sporty", label: "Sporty" },
  { value: "entrepreneur", label: "Entrepreneur" },
  { value: "creative", label: "Creative" },
  { value: "other", label: "Other" },
];

const interestOptions = [
  "Mental health",
  "Fitness",
  "Relationships",
  "Career",
  "Self care",
  "Education",
  "Travel",
  "Music",
  "Art",
  "Sports",
  "Technology",
  "Food",
  "Nature",
  "Books",
  "Movies",
];

const getPasswordStrength = (password: string) => {
  const score = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

  if (score <= 2) {
    return { label: "Weak", color: "#ff5a7c" };
  }
  if (score === 3) {
    return { label: "Fair", color: "#ff85a7" };
  }
  if (score === 4) {
    return { label: "Strong", color: "#ffb7d7" };
  }
  return { label: "Very Strong", color: "#ffd6eb" };
};

export function AuthScreen({
  style,
  passwordRecovery = false,
  onPasswordRecoveryComplete,
  initialMode = "login",
  initialProfile,
}: {
  style?: any;
  passwordRecovery?: boolean;
  onPasswordRecoveryComplete?: () => void;
  initialMode?: AuthMode;
  initialProfile?: {
    uid?: string;
    email?: string | null;
    name?: string;
    favourite?: string[];
    countryCode?: string | null;
    identity?: string;
    age?: number;
  };
}) {
  const [mode, setMode] = useState<AuthMode>(
    passwordRecovery ? "updatePassword" : initialMode,
  );
  const [email, setEmail] = useState(initialProfile?.email ?? "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState(initialProfile?.name ?? "");
  const [photoUrl, setPhotoUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [userId, setUserId] = useState(initialProfile?.uid ?? "");
  const [identity, setIdentity] = useState<IdentityOption>(
    identityOptions.find(({ value }) => value === initialProfile?.identity)
      ?.value ?? "sporty",
  );
  const [age, setAge] = useState(initialProfile?.age?.toString() ?? "");
  const [countryCode, setCountryCode] = useState(
    initialProfile?.countryCode ?? "",
  );
  const [interest, setInterest] = useState(interestOptions[0]);
  const [interests, setInterests] = useState<string[]>(
    initialProfile?.favourite ?? [],
  );
  const [progress, setProgress] = useState(0);
  const [progressActive, setProgressActive] = useState(false);
  const [pulse, setPulse] = useState(false);

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item],
    );
  };
  const [autoSaveTriggered, setAutoSaveTriggered] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const autoSaveAttemptedRef = useRef(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  useEffect(() => {
    if (
      !fullName ||
      !age ||
      !countryCode ||
      interests.length === 0 ||
      !photoUrl ||
      mode !== "profile" ||
      autoSaveTriggered ||
      loading ||
      autoSaveAttemptedRef.current
    ) {
      return;
    }

    autoSaveAttemptedRef.current = true;
    setAutoSaveTriggered(true);
    void handleSaveProfile();
  }, [fullName, age, countryCode, interests, photoUrl, mode, autoSaveTriggered, loading]);

  useEffect(() => {
    if (!progressActive) {
      setProgress(0);
      return;
    }

    setProgress(0);
    const interval = setInterval(() => {
      setProgress((prev) => {
        const next = Math.min(100, prev + Math.floor(Math.random() * 10) + 8);
        return next;
      });
    }, 120);

    return () => clearInterval(interval);
  }, [progressActive]);

  useEffect(() => {
    if (!progressActive) {
      return;
    }
    if (progress >= 100) {
      const timeout = setTimeout(() => setProgressActive(false), 300);
      return () => clearTimeout(timeout);
    }
  }, [progress, progressActive]);

  useEffect(() => {
    if (mode !== "loginSuccess") {
      setPulse(false);
      return;
    }

    const pulseInterval = setInterval(() => {
      setPulse((current) => !current);
    }, 500);

    return () => clearInterval(pulseInterval);
  }, [mode]);
  const showNotice = (title: string, text: string) => {
    setMessage(`${title}: ${text}`);
    if (Platform.OS !== "web") {
      Alert.alert(title, text);
    }
  };

  const showError = (title: string, error: unknown) => {
    let text = "An error occurred. Please try again.";
    if (error instanceof Error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("invalid login credentials")) {
        text = "Invalid email or password. Please try again.";
      } else if (msg.includes("rate limit") || msg.includes("too many")) {
        text = "Too many login attempts. Please try again later.";
      } else if (msg.includes("invalid email")) {
        text = "Invalid email address.";
      } else if (msg.includes("password should be at least")) {
        text = "Password is too weak. Use at least 6 characters.";
      } else if (msg.includes("already registered") || msg.includes("already been registered")) {
        text = "This email is already registered.";
      } else if (msg.includes("email not confirmed")) {
        text = "Please verify your email address before signing in.";
      } else if (
        msg.includes("error sending recovery email") ||
        msg.includes("smtp")
      ) {
        text =
          "The reset email could not be sent. Configure SMTP in Supabase or use an address allowed by its built-in email service.";
      } else {
        text = error.message;
      }
    }
    showNotice(title, text);
  };

  const requireSupabase = () => {
    if (!isSupabaseConfigured) {
      showNotice(
        "Supabase not configured",
        "Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart the app.",
      );
      return null;
    }
    return getSupabaseClient();
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission needed",
        "We need access to your photos to set a profile picture.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setPhotoUrl(result.assets[0].uri);
    }
  };

  const handleLogin = async () => {
    if (!email || !password) {
      showNotice("Missing fields", "Please enter both email and password.");
      return;
    }

    setProgressActive(true);
    setLoading(true);
    setMessage("");
    try {
      const supabase = requireSupabase();
      if (!supabase) return;
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      if (!data.user) throw new Error("Supabase did not return a signed-in user.");
      const user = data.user;
      setUserId(user.id);
      setVerifiedEmail(data.user.email ?? "");

      setMessage("Welcome back to Sikio Chart. Login successful.");
      setMode("loginSuccess");
    } catch (error) {
      showError("Login failed", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async () => {
    if (!email || !password || !confirmPassword) {
      showNotice(
        "Missing fields",
        "Please provide email, password, and confirmation.",
      );
      return;
    }

    if (!fullName) {
      showNotice("Missing name", "Please enter your full name.");
      return;
    }

    if (password !== confirmPassword) {
      showNotice("Password mismatch", "Password and confirmation must match.");
      return;
    }

    if (strength.label === "Weak" || strength.label === "Fair") {
      showNotice(
        "Weak password",
        "Please choose a stronger password with letters, numbers, and symbols.",
      );
      return;
    }

    setLoading(true);
    setMessage("");
    try {
      const supabase = requireSupabase();
      if (!supabase) return;
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            name: fullName.trim(),
            favourite: interests,
            identity,
            interest: interests.join(", "),
            account_stage: "pending_verification",
          },
        },
      });
      if (error) throw error;
      if (!data.user) throw new Error("Supabase did not return the new user.");
      setUserId(data.user.id);
      setVerifiedEmail(data.user.email ?? "");
      if (data.session) {
        setMode("profile");
        setMessage("Account created. Complete your profile to continue.");
        return;
      }
      setMode("verifyEmail");
      setMessage(
        "Verification email sent. Please check your email and click the verification link, then tap the button below.",
      );
    } catch (error) {
      showError("Signup failed", error);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email) {
      showNotice(
        "Missing email",
        "Please enter your email to receive a reset link.",
      );
      return;
    }

    setLoading(true);
    setMessage("");
    try {
      const supabase = requireSupabase();
      if (!supabase) return;
      const redirectTo =
        Platform.OS === "web" && typeof window !== "undefined"
          ? window.location.origin
          : Linking.createURL("/");
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo },
      );
      if (error) throw error;
      setMessage("A password reset link has been sent to your email.");
    } catch (error) {
      showError("Reset failed", error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (!password || !confirmPassword) {
      showNotice("Missing fields", "Enter and confirm your new password.");
      return;
    }
    if (password !== confirmPassword) {
      showNotice("Password mismatch", "The passwords do not match.");
      return;
    }
    if (strength.label === "Weak" || strength.label === "Fair") {
      showNotice(
        "Weak password",
        "Please choose a stronger password with letters, numbers, and symbols.",
      );
      return;
    }

    setLoading(true);
    setMessage("");
    try {
      const supabase = requireSupabase();
      if (!supabase) return;
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setPassword("");
      setConfirmPassword("");
      setMode("passwordUpdated");
    } catch (error) {
      showError("Password update failed", error);
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email || !password) {
      showNotice(
        "Missing credentials",
        "Please enter your email and password to resend verification.",
      );
      return;
    }

    setLoading(true);
    setMessage("");
    try {
      const supabase = requireSupabase();
      if (!supabase) return;
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
      });
      if (error) throw error;
      setMessage("Verification email sent. Check your inbox.");
    } catch (error) {
      showError("Resend failed", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    setLoading(true);
    try {
      const supabase = requireSupabase();
      if (!supabase) return;
      let { data, error } = await supabase.auth.getUser();
      if (error && email && password) {
        const signedIn = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        error = signedIn.error;
        data = { user: signedIn.data.user };
      }
      if (error && !data.user) throw error;
      const currentUser = data.user;
      if (!currentUser) {
        showNotice(
          "Verification check failed",
          "Unable to access your account. Please login again and retry.",
        );
        setMode("login");
        return;
      }

      if (currentUser.email_confirmed_at) {
        setUserId(currentUser.id);
        setMode("profile");
        setMessage("Email verified! Please complete your profile.");
      } else {
        setMessage(
          "Email not yet verified. Please check your inbox and click the verification link.",
        );
      }
    } catch (error) {
      showError("Check failed", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!fullName || !age || !countryCode || !interests.length) {
      showNotice(
        "Missing information",
        "Please enter your name and age, choose your country, and select at least one area of interest.",
      );
      return;
    }

    const supabase = requireSupabase();
    if (!supabase) return;
    const {
      data: { user: currentUser },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError) {
      showError("Save failed", userError);
      return;
    }
    const activeUserId = userId || currentUser?.id;
    if (!activeUserId) {
      showNotice(
        "Not signed in",
        "Please login again before saving your profile.",
      );
      return;
    }

    setLoading(true);
    try {
      const photoPath = photoUrl
        ? await uploadProfilePhoto(activeUserId, photoUrl)
        : null;
      const { error: profileError } = await supabase.from("profiles").upsert(
        {
          id: activeUserId,
          email: email.trim(),
          name: fullName,
          photo_url: photoPath,
          country_code: countryCode,
          favourite: interests,
          identity,
          age: Number(age),
          interest: interests.join(", "),
          profile_complete: true,
          account_stage: "complete",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
      if (profileError) throw profileError;
      const { error: authError } = await supabase.auth.updateUser({
        data: {
          name: fullName,
          avatar_path: photoPath,
        },
      });
      if (authError) throw authError;
      setUserId(activeUserId);
      setMode("complete");
      setMessage("Your profile is saved for Sikio Chart support.");
    } catch (error) {
      showError("Save failed", error);
    } finally {
      setLoading(false);
    }
  };

  const screenTitle =
    mode === "signup"
      ? "SIGN UP TO Sikio Chart"
      : mode === "login"
        ? "LOGIN TO Sikio Chart"
        : mode === "reset"
          ? "RESET PASSWORD"
          : mode === "updatePassword"
            ? "SET NEW PASSWORD"
          : mode === "profile"
            ? isEditingProfile
              ? "UPDATE YOUR PROFILE"
              : "COMPLETE YOUR PROFILE"
            : mode === "signupSuccess"
              ? "SIGN UP SUCCESS"
              : mode === "loginSuccess"
                ? "LOGIN SUCCESS"
                : "WELCOME";

  const getAvatarInitials = (name: string): string => {
    return name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const renderProfileForm = () => {
    if (mode === "complete") {
      return (
        <View style={styles.completeCard}>
          <MaterialIcons name="check-circle" size={60} color="#10b981" />
          <ThemedText type="title">Profile Complete! ✅</ThemedText>
          <ThemedText style={styles.successText}>{message}</ThemedText>
          <ThemedText style={styles.successText}>
            {userId
              ? `Your account is ready to use!`
              : "Your profile is now complete."}
          </ThemedText>
          {photoUrl && (
            <View style={styles.completeAvatarContainer}>
              <Image source={{ uri: photoUrl }} style={styles.completeAvatar} />
            </View>
          )}
          <View style={styles.blankTemplate}>
            <ThemedText type="subtitle">Next Steps</ThemedText>
            <ThemedText>
              You can now start chatting with Dr. Sadick, track your mood, and
              explore wellness resources.
            </ThemedText>
          </View>
          <View style={styles.buttonRow}>
            <Button title="Continue to App" onPress={() => setMode("login")} />
          </View>
          <TouchableOpacity
            style={styles.editProfileButton}
            onPress={() => {
              setMode("profile");
              setIsEditingProfile(true);
            }}
          >
            <MaterialIcons name="edit" size={18} color="#ff8fbd" />
            <ThemedText style={styles.editProfileButtonText}>
              Edit Profile
            </ThemedText>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.formCard}>
        {message ? (
          <ThemedText style={styles.messageText}>{message}</ThemedText>
        ) : null}
        <ThemedText type="subtitle">Enter your full name</ThemedText>
        <TextInput
          style={styles.input}
          placeholder="Full name"
          placeholderTextColor="#999"
          value={fullName}
          onChangeText={setFullName}
        />

        <TouchableOpacity
          style={styles.profilePreviewWrapper}
          onPress={pickImage}
        >
          {photoUrl ? (
            <Image source={{ uri: photoUrl }} style={styles.profilePreview} />
          ) : (
            <View style={styles.emptyPreview}>
              <View
                style={[
                  styles.avatarCircle,
                  { backgroundColor: "#ff8fbd", marginBottom: 8 },
                ]}
              >
                <ThemedText style={styles.avatarText}>
                  {getAvatarInitials(fullName || "EM")}
                </ThemedText>
              </View>
              <ThemedText style={styles.emptyPreviewText}>
                Tap to add photo
              </ThemedText>
            </View>
          )}
        </TouchableOpacity>

        <ThemedText type="subtitle" style={styles.whiteSubtitle}>
          Who are you?
        </ThemedText>
        <View style={styles.optionRow}>
          {identityOptions.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                identity === option.value && styles.optionButtonActive,
              ]}
              onPress={() => setIdentity(option.value)}
            >
              <ThemedText
                style={
                  identity === option.value
                    ? styles.optionTextActive
                    : styles.optionText
                }
              >
                {option.label}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </View>

        <ThemedText type="subtitle">Which country are you in?</ThemedText>
        <View style={styles.input}>
          <Picker
            selectedValue={countryCode}
            onValueChange={(value) => setCountryCode(String(value))}
            accessibilityLabel="Select your country"
          >
            <Picker.Item label="Select your country" value="" />
            {COUNTRY_OPTIONS.map((country) => (
              <Picker.Item
                key={country.code}
                label={country.name}
                value={country.code}
              />
            ))}
          </Picker>
        </View>

        <ThemedText type="subtitle">How old are you?</ThemedText>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder="Age"
          placeholderTextColor="#999"
          value={age}
          onChangeText={setAge}
        />

        <ThemedText type="subtitle">
          What are you interested in? (Select multiple)
        </ThemedText>
        <View style={styles.optionRow}>
          {interestOptions.map((item) => (
            <TouchableOpacity
              key={item}
              style={[
                styles.optionButton,
                interests.includes(item) && styles.optionButtonActive,
              ]}
              onPress={() => toggleInterest(item)}
            >
              <ThemedText
                style={
                  interests.includes(item)
                    ? styles.optionTextActive
                    : styles.optionText
                }
              >
                {item}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <>
            <View style={styles.progressRow}>
              <ActivityIndicator size="small" color="#ff8fbd" />
              <ThemedText style={styles.progressText}>
                Loading... {progress}%
              </ThemedText>
            </View>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.min(progress, 100)}%` },
                ]}
              />
            </View>
          </>
        ) : null}

        <View style={styles.profileButtonRow}>
          <TouchableOpacity
            style={styles.saveProfileButton}
            onPress={handleSaveProfile}
            disabled={loading}
          >
            <MaterialIcons name="check" size={20} color="#fff" />
            <ThemedText style={styles.saveProfileButtonText}>
              {loading ? "Saving..." : "Save Profile"}
            </ThemedText>
          </TouchableOpacity>

          {isEditingProfile && (
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => {
                setIsEditingProfile(false);
                setMode("complete");
              }}
              disabled={loading}
            >
              <MaterialIcons name="close" size={20} color="#ff8fbd" />
              <ThemedText style={styles.cancelButtonText}>Cancel</ThemedText>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const renderForm = () => {
    if (mode === "signupSuccess") {
      return (
        <View style={styles.successCard}>
          <View style={styles.successIconContainer}>
            <MaterialIcons name="mail" size={80} color="#ff8fbd" />
          </View>
          <ThemedText type="title" style={styles.successTitle}>
            Please Verify Your Email
          </ThemedText>
          <ThemedText style={styles.successText}>{message}</ThemedText>
          <View style={styles.verificationCard}>
            <MaterialIcons name="mail" size={24} color="#ff8fbd" />
            <View>
              <ThemedText style={styles.verificationTitle}>
                Verify Your Email
              </ThemedText>
              <ThemedText style={styles.verificationSubtext}>
                Check your inbox at {verifiedEmail}
              </ThemedText>
              <ThemedText style={styles.verificationSteps}>
                Click the verification link to activate your account.
              </ThemedText>
            </View>
          </View>
          <View style={styles.blankTemplate}>
            <ThemedText style={styles.templateText}>
              ✓ Account created ✓ Verification email sent ✗ Email not verified
              yet
            </ThemedText>
          </View>
          <ThemedText style={styles.infoText}>
            Once verified, please proceed to the verification screen to complete
            your account setup.
          </ThemedText>
          <Button title="Verify Email" onPress={() => setMode("verifyEmail")} />
        </View>
      );
    }

    if (mode === "loginSuccess") {
      return (
        <View style={styles.successCard}>
          <View
            style={[styles.successIconContainer, pulse && styles.pulseIcon]}
          >
            <MaterialIcons name="check-circle" size={80} color="#10b981" />
          </View>
          <ThemedText type="title" style={styles.successTitle}>
            Login Successful!
          </ThemedText>
          <ThemedText style={styles.successText}>{message}</ThemedText>
          {progressActive ? (
            <>
              <View style={styles.progressRow}>
                <ActivityIndicator size="small" color="#10b981" />
                <ThemedText style={styles.progressText}>
                  Finalizing... {progress}%
                </ThemedText>
              </View>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${progress}%`, backgroundColor: "#10b981" },
                  ]}
                />
              </View>
            </>
          ) : null}
          <View style={styles.blankTemplate}>
            <ThemedText type="subtitle">
              Welcome back to Sikio Chart.
            </ThemedText>
            <ThemedText>
              Your account is verified and ready. Continue to complete or update
              your profile.
            </ThemedText>
          </View>
          <View style={styles.buttonRow}>
            <Button title="Continue" onPress={() => setMode("profile")} />
          </View>
        </View>
      );
    }

    if (mode === "passwordUpdated") {
      return (
        <View style={styles.successCard}>
          <View style={styles.successIconContainer}>
            <MaterialIcons name="check-circle" size={80} color="#10b981" />
          </View>
          <ThemedText type="title" style={styles.successTitle}>
            Password Updated
          </ThemedText>
          <ThemedText style={styles.successText}>
            Your password has been updated. Continue to your account.
          </ThemedText>
          <Button
            title="Continue"
            onPress={() => onPasswordRecoveryComplete?.()}
          />
        </View>
      );
    }

    if (mode === "verifyEmail") {
      return (
        <View style={styles.successCard}>
          <View style={styles.successIconContainer}>
            <MaterialIcons name="mail-outline" size={80} color="#ff8fbd" />
          </View>
          <ThemedText type="title" style={styles.successTitle}>
            Verify Your Email
          </ThemedText>
          <ThemedText style={styles.successText}>{message}</ThemedText>
          <View style={styles.verificationCard}>
            <MaterialIcons name="alternate-email" size={24} color="#ff8fbd" />
            <View>
              <ThemedText style={styles.verificationTitle}>
                Email sent to
              </ThemedText>
              <ThemedText style={styles.verificationSubtext}>
                {verifiedEmail}
              </ThemedText>
            </View>
          </View>
          <ThemedText style={styles.infoText}>
            Please open your email, click the verification link, then tap {'"I\'ve Verified My Email"'} below to continue.
          </ThemedText>
          <Button title="Back to Login" onPress={() => setMode("login")} />
          <View style={styles.verifyButtonRow}>
            <Button
              title="I've Verified My Email"
              onPress={handleCheckVerification}
              disabled={loading}
            />
            <Button
              title="Resend Email"
              onPress={handleResendVerification}
              disabled={loading}
            />
          </View>
        </View>
      );
    }

    if (mode === "profile") {
      return renderProfileForm();
    }

    const showConfirm = mode === "signup";
    const showReset = mode === "reset";
    const showUpdatePassword = mode === "updatePassword";
    const buttonLabel = showReset
      ? "Send Reset Link"
      : showUpdatePassword
        ? "Update Password"
      : mode === "signup"
        ? "Create Account"
        : "Login";

    return (
      <View style={styles.formCard}>
        <ThemedText type="title">{screenTitle}</ThemedText>

        {!showUpdatePassword && (
          <TextInput
            style={styles.input}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="Email"
            placeholderTextColor="#999"
            value={email}
            onChangeText={setEmail}
          />
        )}

        {showConfirm ? (
          <>
            <TextInput
              style={styles.input}
              placeholder="Full name"
              placeholderTextColor="#999"
              value={fullName}
              onChangeText={setFullName}
            />
            <TouchableOpacity
              style={styles.profilePreviewWrapper}
              onPress={pickImage}
            >
              {photoUrl ? (
                <Image
                  source={{ uri: photoUrl }}
                  style={styles.profilePreview}
                />
              ) : (
                <View style={styles.emptyPreview}>
                  <MaterialIcons
                    name="add-photo-alternate"
                    size={36}
                    color="#ff8fbd"
                  />
                  <ThemedText style={styles.emptyPreviewText}>
                    Tap to select a profile photo
                  </ThemedText>
                </View>
              )}
            </TouchableOpacity>
            <ThemedText type="subtitle" style={styles.whiteSubtitle}>
              Who are you? (optional)
            </ThemedText>
            <View style={styles.optionRow}>
              {identityOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.optionButton,
                    identity === option.value && styles.optionButtonActive,
                  ]}
                  onPress={() => setIdentity(option.value)}
                >
                  <ThemedText
                    style={
                      identity === option.value
                        ? styles.optionTextActive
                        : styles.optionText
                    }
                  >
                    {option.label}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
            <ThemedText type="subtitle">
              Select favourite interests (optional)
            </ThemedText>
            <View style={styles.optionRow}>
              {interestOptions.map((item) => (
                <TouchableOpacity
                  key={item}
                  style={[
                    styles.optionButton,
                    interests.includes(item) && styles.optionButtonActive,
                  ]}
                  onPress={() => toggleInterest(item)}
                >
                  <ThemedText
                    style={
                      interests.includes(item)
                        ? styles.optionTextActive
                        : styles.optionText
                    }
                  >
                    {item}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : null}

        {!showReset && (
          <View style={styles.passwordRow}>
            <TextInput
              style={[styles.input, styles.passwordInput]}
              secureTextEntry={!showPassword}
              placeholder={showUpdatePassword ? "New password" : "Password"}
              placeholderTextColor="#999"
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity
              style={styles.toggleButton}
              onPress={() => setShowPassword((prev) => !prev)}
            >
              <MaterialIcons
                name={showPassword ? "visibility-off" : "visibility"}
                size={22}
                color="#ffd6eb"
              />
            </TouchableOpacity>
          </View>
        )}

        {(showConfirm || showUpdatePassword) && (
          <TextInput
            style={styles.input}
            secureTextEntry
            placeholder={
              showUpdatePassword ? "Confirm new password" : "Confirm Password"
            }
            placeholderTextColor="#999"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
          />
        )}

        {!showReset && (
          <View style={styles.strengthRow}>
            <ThemedText style={styles.strengthLabel}>
              Password strength:
            </ThemedText>
            <ThemedText
              style={[styles.strengthValue, { color: strength.color }]}
            >
              {strength.label}
            </ThemedText>
          </View>
        )}

        {message ? (
          <ThemedText style={styles.messageText}>{message}</ThemedText>
        ) : null}

        {progressActive ? (
          <>
            <View style={styles.progressRow}>
              <ActivityIndicator size="small" color="#ff8fbd" />
              <ThemedText style={styles.progressText}>
                Loading... {progress}%
              </ThemedText>
            </View>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>
          </>
        ) : null}

        <View style={styles.buttonRow}>
          <Button
            title={loading ? "Working…" : buttonLabel}
            onPress={
              showReset
                ? handleResetPassword
                : showUpdatePassword
                  ? handleUpdatePassword
                  : mode === "signup"
                    ? handleSignup
                    : handleLogin
            }
            disabled={loading}
          />
        </View>

        {loading ? <ActivityIndicator style={styles.spinner} /> : null}

        {!showUpdatePassword && (
          <View style={styles.switchRow}>
            {mode !== "login" && (
              <TouchableOpacity onPress={() => setMode("login")}>
                <ThemedText type="link">Login</ThemedText>
              </TouchableOpacity>
            )}
            {mode !== "signup" && (
              <TouchableOpacity onPress={() => setMode("signup")}>
                <ThemedText type="link">Sign Up</ThemedText>
              </TouchableOpacity>
            )}
            {mode !== "reset" && (
              <TouchableOpacity onPress={() => setMode("reset")}>
                <ThemedText type="link">Reset Password</ThemedText>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[styles.container, style]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.titleBar}>
          <ThemedText type="title" style={styles.heroTitle}>
            {screenTitle}
          </ThemedText>
          <ThemedText style={styles.heroSubtitle}>
            Welcome to Sikio Chart — make your health journey feel premium.
          </ThemedText>
        </View>
        <View style={styles.heroCircle}>
          <Image
            source={{
              uri: "https://i.ibb.co/kgTpNWTG/icon.png",
            }}
            style={styles.heroImage}
            resizeMode="cover"
          />
        </View>
        {!isSupabaseConfigured && (
          <ThemedText>
            Supabase setup is required. Add EXPO_PUBLIC_SUPABASE_URL and
            EXPO_PUBLIC_SUPABASE_ANON_KEY to your .env file, then restart Expo.
          </ThemedText>
        )}
        {renderForm()}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  content: {
    padding: 24,
    paddingTop: 48,
    gap: 20,
  },
  titleBar: {
    gap: 10,
    marginBottom: 8,
  },
  heroTitle: {
    color: "#fff",
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  heroSubtitle: {
    color: "#f4c0d9",
    fontSize: 16,
    lineHeight: 22,
  },
  heroCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 2,
    borderColor: "rgba(255,115,176,0.45)",
    alignSelf: "center",
    marginBottom: 20,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  formCard: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderColor: "#ff8fbd",
    borderWidth: 1,
    borderRadius: 24,
    padding: 22,
    gap: 16,
    shadowColor: "#ff65b4",
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 6,
  },
  successCard: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderColor: "#ff8fbd",
    borderWidth: 1,
    borderRadius: 24,
    padding: 22,
    gap: 16,
  },
  completeCard: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderColor: "#ff8fbd",
    borderWidth: 1,
    borderRadius: 24,
    padding: 22,
    gap: 16,
  },
  blankTemplate: {
    borderWidth: 1,
    borderColor: "#ff9fcb",
    borderRadius: 16,
    padding: 18,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  input: {
    borderWidth: 1,
    borderColor: "#ff8bbc",
    borderRadius: 14,
    padding: 14,
    color: "#fff",
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  passwordInput: {
    flex: 1,
  },
  toggleButton: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  toggleText: {
    color: "#ffd6eb",
    fontWeight: "600",
  },
  strengthRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  strengthLabel: {
    color: "#f8f0f7",
  },
  strengthValue: {
    fontWeight: "700",
  },
  buttonRow: {
    marginTop: 8,
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 16,
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  imageRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  imageInput: {
    flex: 1,
  },
  addImageButton: {
    borderRadius: 14,
    padding: 10,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  profilePreviewWrapper: {
    alignSelf: "center",
    width: 120,
    height: 120,
    borderRadius: 20,
    overflow: "hidden",
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#ff8fbd",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  profilePreview: {
    width: "100%",
    height: "100%",
  },
  emptyPreview: {
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  emptyPreviewText: {
    color: "#ffd6eb",
    fontSize: 12,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "700",
  },
  successIconContainer: {
    alignItems: "center",
    marginBottom: 12,
  },
  successTitle: {
    color: "#fff",
    textAlign: "center",
    marginBottom: 8,
  },
  verificationCard: {
    flexDirection: "row",
    backgroundColor: "rgba(255, 143, 189, 0.1)",
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#ff8fbd",
    marginTop: 12,
  },
  verificationTitle: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
    marginBottom: 4,
  },
  verificationSubtext: {
    color: "#ffd6eb",
    fontSize: 13,
    marginBottom: 4,
  },
  verificationSteps: {
    color: "#f5e6f0",
    fontSize: 12,
  },
  templateText: {
    color: "#ffd6eb",
    fontSize: 13,
    lineHeight: 20,
  },
  infoText: {
    color: "#ffd6eb",
    fontSize: 13,
    textAlign: "center",
    marginVertical: 12,
  },
  verifyButtonRow: {
    marginTop: 12,
  },
  completeAvatarContainer: {
    alignItems: "center",
    marginVertical: 16,
  },
  completeAvatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: "#ff8fbd",
  },
  editProfileButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ff8fbd",
    backgroundColor: "rgba(255, 143, 189, 0.08)",
    marginTop: 12,
  },
  editProfileButtonText: {
    color: "#ff8fbd",
    fontWeight: "600",
    fontSize: 14,
  },
  profileButtonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  saveProfileButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#10b981",
    borderRadius: 12,
    paddingVertical: 14,
  },
  saveProfileButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
  },
  cancelButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ff8fbd",
    paddingVertical: 14,
  },
  cancelButtonText: {
    color: "#ff8fbd",
    fontWeight: "600",
    fontSize: 14,
  },
  optionButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  optionButtonActive: {
    borderColor: "#ff4f9c",
    backgroundColor: "rgba(255,79,156,0.18)",
  },
  optionText: {
    color: "#f5e6f0",
  },
  whiteSubtitle: {
    color: "#fff",
  },
  optionTextActive: {
    color: "#fff",
    fontWeight: "700",
  },
  messageText: {
    color: "#ffd6eb",
  },
  successText: {
    color: "#fff",
    fontSize: 16,
    lineHeight: 22,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 10,
  },
  progressText: {
    color: "#ffd6eb",
    fontSize: 14,
  },
  progressBar: {
    width: "100%",
    height: 6,
    borderRadius: 6,
    backgroundColor: "rgba(255,255,255,0.1)",
    overflow: "hidden",
    marginTop: 8,
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#ff8fbd",
  },
  pulseIcon: {
    transform: [{ scale: 1.06 }],
  },
  spinner: {
    marginTop: 10,
  },
});
