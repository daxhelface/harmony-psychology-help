import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { db } from "../firebaseConfig";

type Note = {
  id: string;
  title: string;
};

const notesCollection = collection(db, "notes");

export function FirebaseExample() {
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchNotes = async () => {
    setLoading(true);
    try {
      const notesQuery = query(notesCollection, orderBy("createdAt", "desc"));
      const snapshot = await getDocs(notesQuery);
      const items = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as { title: string }),
      }));
      setNotes(items);
    } catch (error: any) {
      Alert.alert("Fetch error", error?.message ?? "Unable to read data");
    } finally {
      setLoading(false);
    }
  };

  const addNote = async () => {
    if (!title.trim()) {
      Alert.alert("Enter text", "Please enter a note before saving.");
      return;
    }

    setLoading(true);
    try {
      await addDoc(notesCollection, {
        title: title.trim(),
        createdAt: new Date(),
      });
      setTitle("");
      await fetchNotes();
    } catch (error: any) {
      Alert.alert("Save error", error?.message ?? "Unable to save note");
    } finally {
      setLoading(false);
    }
  };

  const createUser = async () => {
    try {
      await setDoc(doc(db, "users", "user1"), {
        name: "Kelvin",
        age: 22,
      });
      console.log("User created ✅");
      Alert.alert("Success", "User created");
    } catch (error: any) {
      console.log("ERROR:", error);
      Alert.alert("Error", error?.message);
    }
  };

  useEffect(() => {
    const test = async () => {
      try {
        await setDoc(doc(db, "test", "one"), {
          message: "Hello Firestore 🔥"
        });
        console.log("SUCCESS WRITE");
      } catch (e) {
        console.log("FAIL:", e);
      }
    };

    test();
  }, []);

  return (
    <ThemedView style={styles.container}>
      <ThemedText type="title">Firebase Firestore Example</ThemedText>
      <TextInput
        style={styles.input}
        value={title}
        onChangeText={setTitle}
        placeholder="Enter note text"
        placeholderTextColor="#888"
      />
      <Button
        title={loading ? "Working…" : "Add note"}
        onPress={addNote}
        disabled={loading}
      />
      <ScrollView style={styles.notesContainer}>
        {notes.map((note) => (
          <View key={note.id} style={styles.note}>
            <ThemedText>{note.title}</ThemedText>
          </View>
        ))}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 16,
    gap: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: "#999",
    borderRadius: 8,
    padding: 10,
    color: "#111",
  },
  notesContainer: {
    marginTop: 12,
    maxHeight: 240,
  },
  note: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
});
