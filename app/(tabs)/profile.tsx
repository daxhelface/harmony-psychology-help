import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Asset } from "expo-asset";
import { Picker } from "@react-native-picker/picker";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Linking,
    Platform,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useAuth } from "@/contexts/AuthContext";
import { getSupabaseClient } from "@/supabaseClient";
import { COUNTRY_OPTIONS, getCountryName } from "@/constants/countries";
import { uploadProfilePhoto } from "@/utils/profile-photo";

export default function ProfileScreen() {
  const { user, profile } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editInterest, setEditInterest] = useState("");
  const [editPhoto, setEditPhoto] = useState("");
  const [editCountryCode, setEditCountryCode] = useState("");
  const [loading, setLoading] = useState(false);

  const rootContainerStyle = styles.container;

  const displayName = user?.user_metadata?.name || profile?.name || "Your Name";
  const photo = profile?.photoUrl || "https://i.ibb.co/8mM61s8/default-avatar.png";
  const countryName = getCountryName(profile?.countryCode) || "Not set yet";
  const interest = Array.isArray(profile?.favourite)
    ? profile.favourite.join(", ")
    : profile?.favourite || profile?.interest || "Not set yet";
  const identity = profile?.identity || "Self discovery";
  const email = user?.email || profile?.email || "No email available";

  const initializeEdit = () => {
    setEditName(displayName);
    setEditInterest(interest);
    setEditPhoto(profile?.photoUrl || "");
    setEditCountryCode(profile?.countryCode || "");
    setIsEditing(true);
  };

  const jamiiHuruPdf = require("../../assets/images/JAMII HURU COMPLITY.pdf");
  const jamiiHuruImage = require("../../assets/images/jamii.jpg");
  const websiteUrl = "https://sikio-chart.netlify.app/";
  const privacyUrl = "https://sikio-chart.netlify.app/privacy-policy/";

  const openExternalLink = async (url: string) => {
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
  };

  const handleOpenJamiiHuruBook = async () => {
    try {
      const asset = Asset.fromModule(jamiiHuruPdf);
      await asset.downloadAsync();
      const localUri = asset.localUri || asset.uri;

      if (!localUri) {
        Alert.alert("Book unavailable", "The Jamii Huru PDF could not be loaded.");
        return;
      }

      await Linking.openURL(localUri);
    } catch (error) {
      console.warn("Open Jamii Huru failed", error);
      Alert.alert("Unable to open book", "Please try again later.");
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete account",
      "This will permanently remove your account and saved data. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            Alert.alert("Account deletion", "Account deletion is not available in this demo build.");
          },
        },
      ],
    );
  };

  const handleRateApp = async () => {
    const packageName = "com.ngowo.harmonypsychologyhelp";
    try {
      if (Platform.OS === "android") {
        // Try in-app review first (dynamic import)
        let StoreReviewModule: any = null;
        try {
          StoreReviewModule = await import('expo-store-review');
        } catch {
          StoreReviewModule = null;
        }

        try {
          const available = await StoreReviewModule?.isAvailableAsync?.();
          if (available) {
            await StoreReviewModule?.requestReview?.();
            return;
          }
        } catch {
          // ignore and fallback to market link
        }

        const marketUrl = `market://details?id=${packageName}`;
        const canOpen = await Linking.canOpenURL(marketUrl);
        if (canOpen) {
          await Linking.openURL(marketUrl);
          return;
        }
      }

      // Fallback to web Play Store
      const webUrl = `https://play.google.com/store/apps/details?id=${packageName}`;
      await Linking.openURL(webUrl);
    } catch (error) {
      console.warn("Rate app failed", error);
      Alert.alert("Unable to open store", "Please visit the Play Store to rate the app.");
    }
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
      setEditPhoto(result.assets[0].uri);
    }
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert("Error", "Name cannot be empty");
      return;
    }

    setLoading(true);
    try {
      if (!user) throw new Error("You must be signed in to update your profile.");
      const supabase = getSupabaseClient();
      if (!editCountryCode) throw new Error("Please choose your country.");
      const photoPath =
        editPhoto && editPhoto !== profile?.photoUrl
          ? await uploadProfilePhoto(user.id, editPhoto)
          : profile?.photoPath || null;

      const { error: profileError } = await supabase.from("profiles").upsert(
        {
          id: user.id,
          email: user.email,
          name: editName.trim(),
          photo_url: photoPath,
          country_code: editCountryCode,
          favourite: editInterest
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          interest: editInterest,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
      if (profileError) throw profileError;
      const { error: authError } = await supabase.auth.updateUser({
        data: {
          name: editName.trim(),
          avatar_path: photoPath,
        },
      });
      if (authError) throw authError;
      Alert.alert("Success", "Profile updated successfully!");
      setIsEditing(false);
    } catch (error) {
      Alert.alert(
        "Error",
        error instanceof Error ? error.message : "Failed to update profile",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemedView style={rootContainerStyle}>
      <ScrollView contentContainerStyle={styles.content}>
        {isEditing ? (
          // Edit Mode
          <View style={styles.editCard}>
            <ThemedText type="title" style={styles.editTitle}>
              Edit Profile
            </ThemedText>

            <TouchableOpacity
              style={styles.editPhotoWrapper}
              onPress={pickImage}
            >
              <Image
                source={{ uri: editPhoto }}
                style={styles.editPhotoImage}
              />
              <View style={styles.photoEditOverlay}>
                <MaterialIcons name="camera-alt" size={24} color="#fff" />
              </View>
            </TouchableOpacity>

            <ThemedText style={styles.editLabel}>Full Name</ThemedText>
            <TextInput
              style={styles.editInput}
              value={editName}
              onChangeText={setEditName}
              placeholder="Enter your name"
              placeholderTextColor="#999"
            />

            <ThemedText style={styles.editLabel}>Country</ThemedText>
            <View style={styles.editCountryPicker}>
              <Picker
                selectedValue={editCountryCode}
                onValueChange={(value) => setEditCountryCode(String(value))}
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

            <ThemedText style={styles.editLabel}>Favorite Interest</ThemedText>
            <TextInput
              style={styles.editInput}
              value={editInterest}
              onChangeText={setEditInterest}
              placeholder="Enter your interest"
              placeholderTextColor="#999"
            />

            <View style={styles.editButtonRow}>
              <TouchableOpacity
                style={styles.saveButton}
                onPress={handleSaveProfile}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <MaterialIcons name="check" size={20} color="#fff" />
                    <ThemedText style={styles.saveButtonText}>Save</ThemedText>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelEditButton}
                onPress={() => setIsEditing(false)}
                disabled={loading}
              >
                <MaterialIcons name="close" size={20} color="#ff8fbd" />
                <ThemedText style={styles.cancelEditButtonText}>
                  Cancel
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          // View Mode
          <>
            <View style={styles.headerCard}>
              <View style={styles.imageWrapper}>
                <Image source={{ uri: photo }} style={styles.avatar} />
              </View>
              <View style={styles.headerText}>
                <ThemedText type="title" style={styles.nameText}>
                  Hi {displayName.split(" ")[0] || "there"}.
                </ThemedText>
                <ThemedText style={styles.subtitle}>
                  Your Sikio chart profile is ready. Keep your photo, interests
                  and mood journey visible here.
                </ThemedText>
                <TouchableOpacity
                  style={styles.editButton}
                  onPress={initializeEdit}
                >
                  <MaterialIcons name="edit" size={16} color="#ff8fbd" />
                  <ThemedText style={styles.editButtonText}>Edit</ThemedText>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View style={styles.infoCard}>
                <ThemedText type="subtitle" style={styles.cardTitle}>
                  Email
                </ThemedText>
                <ThemedText style={styles.cardDescription}>{email}</ThemedText>
              </View>
              <View style={styles.infoCardAccent}>
                <ThemedText type="subtitle" style={styles.cardTitleAccent}>
                  Favorite
                </ThemedText>
                <ThemedText
                  style={styles.cardDescriptionAccent}
                  numberOfLines={2}
                >
                  {interest}
                </ThemedText>
              </View>
            </View>

            <View style={styles.detailCard}>
              <ThemedText type="subtitle" style={styles.sectionTitle}>
                Profile details
              </ThemedText>
              <View style={styles.detailRow}>
                <View style={styles.detailItem}>
                  <ThemedText style={styles.detailLabel}>Identity</ThemedText>
                  <ThemedText style={styles.detailValue}>{identity}</ThemedText>
                </View>
                <View style={styles.detailItem}>
                  <ThemedText style={styles.detailLabel}>Interest</ThemedText>
                  <ThemedText style={styles.detailValue}>{interest}</ThemedText>
                </View>
              </View>
              <View style={styles.detailItem}>
                <ThemedText style={styles.detailLabel}>Country</ThemedText>
                <ThemedText style={styles.detailValue}>{countryName}</ThemedText>
              </View>
            </View>

            <View style={styles.tipsCard}>
              <ThemedText type="subtitle" style={styles.sectionTitle}>
                Today&apos;s mood tip
              </ThemedText>
              <ThemedText style={styles.tipText}>
                Record one thing that made you feel grateful, loved, or calm
                today. Your profile can help you stay grounded and in control.
              </ThemedText>
            </View>

            <TouchableOpacity
              style={styles.bookRow}
              activeOpacity={0.8}
              onPress={handleOpenJamiiHuruBook}
            >
              <View style={styles.bookRowLeft}>
                <Image
                  source={jamiiHuruImage}
                  style={styles.bookImage}
                  resizeMode="cover"
                />
                <View>
                  <ThemedText style={styles.bookTitle}>Jamii Huru</ThemedText>
                  <ThemedText style={styles.bookSubtitle}>Read the book</ThemedText>
                </View>
              </View>
              <MaterialIcons name="chevron-right" size={22} color="#ff4e8a" />
            </TouchableOpacity>

            <View style={styles.rateCard}>
              <TouchableOpacity style={styles.rateButton} onPress={handleRateApp}>
                <MaterialIcons name="star" size={18} color="#fff" />
                <ThemedText style={styles.rateButtonText}>Rate us on Play Store</ThemedText>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  containerDark: {
    flex: 1,
    backgroundColor: "#111827",
  },
  scrollViewDark: {
    backgroundColor: "#111827",
  },
  content: {
    padding: 20,
    gap: 18,
  },
  contentDark: {
    backgroundColor: "#111827",
  },
  headerCard: {
    backgroundColor: "#ff4e8a",
    borderRadius: 28,
    padding: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    shadowColor: "#ff4e8a",
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 8,
  },
  imageWrapper: {
    width: 94,
    height: 94,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: "#fff",
    overflow: "hidden",
    backgroundColor: "#fff",
  },
  avatar: {
    width: "100%",
    height: "100%",
  },
  headerText: {
    flex: 1,
  },
  nameText: {
    color: "#fff",
    marginBottom: 6,
    fontSize: 26,
  },
  subtitle: {
    color: "#fff",
    lineHeight: 24,
  },
  infoRow: {
    flexDirection: "row",
    gap: 14,
  },
  infoCard: {
    flex: 1,
    backgroundColor: "#fff7fa",
    borderRadius: 22,
    padding: 18,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 3,
  },
  infoCardAccent: {
    flex: 1,
    backgroundColor: "#ffe6f1",
    borderRadius: 22,
    padding: 18,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 3,
  },
  cardTitle: {
    color: "#333",
    marginBottom: 8,
  },
  cardTitleAccent: {
    color: "#ff4e8a",
    marginBottom: 8,
  },
  cardDescription: {
    color: "#4b5563",
    lineHeight: 22,
  },
  cardDescriptionAccent: {
    color: "#933c68",
    lineHeight: 22,
  },
  detailCard: {
    backgroundColor: "#fff4f8",
    borderRadius: 24,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 3,
  },
  sectionTitle: {
    marginBottom: 14,
    color: "#111827",
  },
  detailRow: {
    flexDirection: "row",
    gap: 14,
  },
  detailItem: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 16,
  },
  detailLabel: {
    color: "#6b7280",
    marginBottom: 6,
  },
  detailValue: {
    color: "#111827",
    fontSize: 16,
    fontWeight: "700",
  },
  tipsCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: "#ff4e8a",
  },
  tipText: {
    color: "#4b5563",
    lineHeight: 22,
  },
  bookRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff4f8",
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#ffd3e5",
  },
  bookRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  bookImage: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#ffe0e9",
  },
  bookTitle: {
    color: "#111827",
    fontWeight: "700",
    fontSize: 15,
  },
  bookSubtitle: {
    color: "#6b7280",
    fontSize: 12,
    marginTop: 2,
  },
  settingsCard: {
    backgroundColor: "#fff4f8",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "#ffd3e5",
  },
  settingsCardDark: {
    backgroundColor: "#1f2937",
    borderColor: "#374151",
  },
  settingsHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    gap: 10,
  },
  settingsTitle: {
    color: "#111827",
    fontWeight: "700",
  },
  settingsTitleDark: {
    color: "#f9fafb",
  },
  deleteAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: "#ffe0e9",
  },
  deleteActionText: {
    color: "#ff4e8a",
    fontWeight: "700",
    fontSize: 11,
  },
  settingsItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f7d7e5",
  },
  settingsLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  settingsIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#ffe0e9",
    alignItems: "center",
    justifyContent: "center",
  },
  settingsText: {
    color: "#111827",
    fontWeight: "600",
    fontSize: 14,
  },
  settingsTextDark: {
    color: "#f3f4f6",
  },
  toggleText: {
    color: "#ff4e8a",
    fontWeight: "700",
    fontSize: 12,
  },
  toggleTextDark: {
    color: "#f9a8d4",
  },
  rateCard: {
    marginTop: 12,
    alignItems: "center",
  },
  rateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#ff4e8a",
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  rateButtonText: {
    color: "#fff",
    fontWeight: "700",
    marginLeft: 6,
  },
  // Edit mode styles
  editCard: {
    backgroundColor: "#fff4f8",
    borderRadius: 24,
    padding: 20,
    gap: 16,
  },
  editTitle: {
    color: "#111827",
    marginBottom: 12,
  },
  editPhotoWrapper: {
    position: "relative",
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: "hidden",
    alignSelf: "center",
    marginBottom: 16,
  },
  editPhotoImage: {
    width: "100%",
    height: "100%",
  },
  photoEditOverlay: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 40,
    height: 40,
    backgroundColor: "#ff4e8a",
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  editLabel: {
    color: "#111827",
    fontWeight: "600",
    marginBottom: 6,
  },
  editInput: {
    borderWidth: 1,
    borderColor: "#ff8fbd",
    borderRadius: 12,
    padding: 12,
    color: "#111827",
    backgroundColor: "#fff",
    marginBottom: 12,
  },
  editCountryPicker: {
    borderWidth: 1,
    borderColor: "#ff8fbd",
    borderRadius: 12,
    backgroundColor: "#fff",
    marginBottom: 12,
    overflow: "hidden",
  },
  editButtonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  saveButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#10b981",
    borderRadius: 12,
    paddingVertical: 14,
  },
  saveButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
  },
  cancelEditButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ff8fbd",
    paddingVertical: 14,
  },
  cancelEditButtonText: {
    color: "#ff8fbd",
    fontWeight: "600",
    fontSize: 14,
  },
  editButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: "#ffe0e9",
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  editButtonText: {
    color: "#ff4e8a",
    fontWeight: "600",
    fontSize: 12,
  },
});
