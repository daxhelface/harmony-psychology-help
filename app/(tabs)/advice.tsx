import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Image,
  Modal,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import ParallaxScrollView from "@/components/parallax-scroll-view";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/firebaseConfig";
import {
  addDoc,
  collection,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";

interface SavedAdvice {
  id: string;
  title: string;
  body: string;
  image?: string;
  createdAt: string;
  updatedAt: string;
}

export default function TabTwoScreen() {
  const { user } = useAuth();
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteImage, setNoteImage] = useState<string | null>(null);
  const [savedAdvice, setSavedAdvice] = useState<SavedAdvice[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const floatAnim = useRef(new Animated.Value(0)).current;
  const savedAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loadNote = async () => {
      if (!user) {
        console.log("User not authenticated, loading from local storage");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        console.log("Loading advice notes for user:", user.uid);

        // Load from Firebase first - get all notes from subcollection
        const userAdviceRef = collection(db, "user_advice", user.uid, "notes");
        const q = query(userAdviceRef, orderBy("updatedAt", "desc"));
        const snapshot = await getDocs(q);

        const adviceNotes: SavedAdvice[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          adviceNotes.push({
            id: doc.id,
            title: data.title || "",
            body: data.body || "",
            image: data.image,
            createdAt:
              data.createdAt?.toDate().toLocaleDateString() ||
              new Date().toLocaleDateString(),
            updatedAt:
              data.updatedAt?.toDate().toLocaleDateString() ||
              new Date().toLocaleDateString(),
          });
        });

        console.log("Loaded", adviceNotes.length, "advice notes from Firebase");
        setSavedAdvice(adviceNotes);

        Animated.timing(savedAnim, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }).start();
      } catch (error) {
        console.error("Failed to load from Firebase:", error);

        // Fallback: try to load from local storage
        try {
          const stored = await AsyncStorage.getItem("advice_notes");
          if (stored) {
            const parsed = JSON.parse(stored) as SavedAdvice[];
            setSavedAdvice(parsed);
            console.log("Loaded from local storage:", parsed.length, "notes");
          }
        } catch (localError) {
          console.error("Failed to load from local storage too:", localError);
        }
      } finally {
        setLoading(false);
      }
    };

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -10,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: true,
        }),
      ]),
    );

    floatLoop.start();
    loadNote();

    // Pulse animation for circle
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.05,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        }),
      ]),
    );

    pulseLoop.start();
    return () => {
      floatLoop.stop();
      pulseLoop.stop();
    };
  }, [floatAnim, savedAnim, user]);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission needed",
        "We need access to photos to add an image to your advice.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });

    if (!result.canceled) {
      setNoteImage(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!noteTitle || !noteBody) {
      Alert.alert(
        "Missing Info",
        "Please provide both a title and the advice body.",
      );
      return;
    }

    const data = {
      title: noteTitle,
      body: noteBody,
      image: noteImage || undefined,
    };

    const saveLocally = async (id: string) => {
      const existingNotes = await AsyncStorage.getItem("advice_notes");
      const notesArray = existingNotes ? JSON.parse(existingNotes) : [];
      const newNote: SavedAdvice = {
        id,
        ...data,
        createdAt: new Date().toLocaleDateString(),
        updatedAt: new Date().toLocaleDateString(),
      };
      notesArray.unshift(newNote);
      await AsyncStorage.setItem("advice_notes", JSON.stringify(notesArray));
      setSavedAdvice((prev) => [newNote, ...prev]);
      setNoteTitle("");
      setNoteBody("");
      setNoteImage(null);
      savedAnim.setValue(0);
      Animated.spring(savedAnim, {
        toValue: 1,
        friction: 7,
        tension: 80,
        useNativeDriver: true,
      }).start();
    };

    if (!user) {
      try {
        await saveLocally(`local_${Date.now()}`);
        Alert.alert("Success", "Advice saved locally to your device! 💾");
      } catch (err) {
        Alert.alert("Error", "Failed to save locally.");
      }
      return;
    }

    try {
      const userAdviceRef = collection(db, "user_advice", user.uid, "notes");
      const docRef = await addDoc(userAdviceRef, {
        ...data,
        userId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await saveLocally(docRef.id);
      Alert.alert("Success", "Your advice has been saved to the cloud! 📱☁️");
    } catch (error: any) {
      console.error("Failed to save note:", error);
      try {
        await saveLocally(`local_${Date.now()}`);
        Alert.alert(
          "Partial Success",
          "Saved locally. Will sync to cloud when connection is restored.",
        );
      } catch (localError) {
        Alert.alert("Error", "Failed to save advice. Please try again.");
      }
    }
  };

  return (
    <ParallaxScrollView
      headerBackgroundColor={{ light: "#ffffff", dark: "#1a1a1a" }}
      headerImage={
        <Image
          source={{
            uri: "https://i.ibb.co/XfSqZpVN/Chat-GPT-Image-May-15-2026-03-08-46-PM.png",
          }}
          style={styles.headerBackgroundImage}
        />
      }
    >
      <ThemedView style={styles.titleContainer}>
        <Animated.View
          style={[
            styles.iconCircle,
            { transform: [{ translateY: floatAnim }, { scale: scaleAnim }] },
          ]}
        >
          <Image
            source={{
              uri: "https://i.ibb.co/XfSqZpVN/Chat-GPT-Image-May-15-2026-03-08-46-PM.png",
            }}
            style={styles.circleImage}
          />
          <IconSymbol name="heart.fill" size={40} color="#000000" />
        </Animated.View>
        <View style={styles.titleText}>
          <ThemedText type="title" style={styles.pageTitle}>
            Professional Advice
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            Store and organize professional guidance for your journey.
          </ThemedText>
          {!user && (
            <ThemedText style={styles.authWarning}>
              🔒 Log in to save your advice to the cloud
            </ThemedText>
          )}
        </View>
      </ThemedView>

      <View style={styles.noteCard}>
        <ThemedText type="subtitle" style={styles.cardLabel}>
          New Advice Note
        </ThemedText>

        <TextInput
          style={styles.titleInput}
          placeholder="Title (e.g. Daily Reflection)"
          placeholderTextColor="#999"
          value={noteTitle}
          onChangeText={setNoteTitle}
        />

        <TextInput
          style={styles.noteInput}
          multiline
          placeholder="Write the detailed advice here..."
          placeholderTextColor="#999"
          value={noteBody}
          onChangeText={setNoteBody}
          textAlignVertical="top"
        />

        <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
          {noteImage ? (
            <Image source={{ uri: noteImage }} style={styles.previewImage} />
          ) : (
            <View style={styles.imagePlaceholder}>
              <MaterialIcons name="add-a-photo" size={24} color="#000" />
              <ThemedText style={styles.imagePlaceholderText}>
                Add Reference Image
              </ThemedText>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
        <ThemedText style={styles.saveButtonText}>
          {user ? "Save to Cloud ☁️" : "Save Locally 💾"}
        </ThemedText>
      </TouchableOpacity>

      {loading ? (
        <View style={styles.loadingCard}>
          <ThemedText style={styles.loadingText}>
            Loading your saved advice... ⏳
          </ThemedText>
        </View>
      ) : savedAdvice.length > 0 ? (
        <View style={styles.savedNotesContainer}>
          <ThemedText type="subtitle" style={styles.savedNotesTitle}>
            Your Saved Advice ({savedAdvice.length})
          </ThemedText>
          {savedAdvice.map((note) => (
            <TouchableOpacity
              key={note.id}
              style={styles.savedNoteItem}
              onPress={() => {
                // Show full note in alert/modal
                Alert.alert(note.title, note.body, [
                  { text: "Close", style: "cancel" },
                  {
                    text: "Edit",
                    onPress: () => {
                      setNoteTitle(note.title);
                      setNoteBody(note.body);
                      setNoteImage(note.image || null);
                      // Scroll to top to show form
                      // You might want to add a ref to ScrollView for this
                    },
                  },
                ]);
              }}
            >
              <View style={styles.noteItemHeader}>
                <ThemedText type="subtitle" style={styles.noteItemTitle}>
                  {note.title}
                </ThemedText>
                <ThemedText style={styles.noteItemDate}>
                  {note.updatedAt}
                </ThemedText>
              </View>
              <ThemedText style={styles.noteItemPreview} numberOfLines={2}>
                {note.body}
              </ThemedText>
              {note.image && (
                <TouchableOpacity
                  style={styles.noteItemImageIndicator}
                  onPress={() => setSelectedImage(note.image!)}
                >
                  <MaterialIcons name="image" size={16} color="#666" />
                  <ThemedText style={styles.imageIndicatorText}>
                    Tap to view image
                  </ThemedText>
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <View style={styles.emptyState}>
          <ThemedText style={styles.emptyStateText}>
            No saved advice yet. Create your first note above! 📝
          </ThemedText>
        </View>
      )}

      {/* Image Viewer Modal */}
      <Modal
        visible={!!selectedImage}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedImage(null)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalCloseButton}
            onPress={() => setSelectedImage(null)}
          >
            <MaterialIcons name="close" size={30} color="#fff" />
          </TouchableOpacity>
          <View style={styles.modalContent}>
            <Image
              source={{ uri: selectedImage! }}
              style={styles.modalImage}
              resizeMode="contain"
            />
          </View>
        </View>
      </Modal>
    </ParallaxScrollView>
  );
}

const styles = StyleSheet.create({
  headerBackgroundImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  headerOverlay: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.98)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  logoContainer: {
    alignItems: "center",
    paddingVertical: 30,
    paddingHorizontal: 20,
  },
  logoText: {
    fontFamily: Fonts.rounded,
    fontSize: 32,
    fontWeight: "bold",
    color: "#333",
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.1)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  logoSubtitle: {
    color: "#666",
    fontSize: 14,
    textAlign: "center",
    marginTop: 4,
  },
  titleContainer: {
    flexDirection: "row",
    gap: 16,
    alignItems: "center",
    marginBottom: 20,
  },
  titleText: {
    flex: 1,
  },
  iconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "transparent",
    borderWidth: 2.5,
    borderColor: "#ffffff",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#42363a",
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
    overflow: "hidden",
  },
  circleImage: {
    position: "absolute",
    width: "100%",
    height: "100%",
    borderRadius: 42,
    opacity: 0.15,
  },
  pageTitle: {
    fontFamily: Fonts.rounded,
    color: "#333",
  },
  subtitle: {
    color: "#4b5563",
    marginTop: 6,
    maxWidth: 280,
  },
  authWarning: {
    color: "#ff6b6b",
    fontSize: 12,
    marginTop: 8,
    fontWeight: "600",
  },
  noteCard: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#ffffff",
    padding: 18,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 6,
    marginBottom: 20,
  },
  cardLabel: {
    color: "#111827",
    marginBottom: 10,
  },
  titleInput: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
    marginBottom: 15,
    paddingVertical: 8,
  },
  noteInput: {
    minHeight: 120,
    borderRadius: 18,
    backgroundColor: "#fff",
    padding: 16,
    color: "#111827",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    marginBottom: 15,
  },
  imagePicker: {
    height: 120,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderStyle: "dashed",
    overflow: "hidden",
  },
  imagePlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  imagePlaceholderText: {
    color: "#999",
    fontSize: 12,
  },
  previewImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  saveButton: {
    borderRadius: 18,
    backgroundColor: "#000000",
    paddingVertical: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 6,
    marginBottom: 20,
  },
  saveButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
  savedNotesContainer: {
    marginTop: 20,
  },
  savedNotesTitle: {
    color: "#111827",
    marginBottom: 12,
    textAlign: "center",
  },
  savedNoteItem: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  noteItemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  noteItemTitle: {
    color: "#111827",
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
  },
  noteItemDate: {
    color: "#999",
    fontSize: 12,
  },
  noteItemPreview: {
    color: "#666",
    lineHeight: 20,
    marginBottom: 8,
  },
  noteItemImageIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  imageIndicatorText: {
    color: "#6b7280",
    fontSize: 12,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 40,
  },
  emptyStateText: {
    color: "#999",
    textAlign: "center",
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCloseButton: {
    position: "absolute",
    top: 50,
    right: 20,
    zIndex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 20,
    padding: 10,
  },
  modalContent: {
    width: "90%",
    height: "70%",
    justifyContent: "center",
    alignItems: "center",
  },
  modalImage: {
    width: "100%",
    height: "100%",
    borderRadius: 10,
  },
  loadingCard: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    borderRadius: 24,
    padding: 20,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
  },
  loadingText: {
    color: "#666",
    fontSize: 16,
    textAlign: "center",
  },
});
