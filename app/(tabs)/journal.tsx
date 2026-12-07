import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Print from "expo-print";
import { useCallback, useEffect, useState } from "react";
import {
    Alert,
    KeyboardAvoidingView,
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
import { useAppTheme } from "@/contexts/ThemeContext";
import { getSupabaseClient } from "@/supabaseClient";

const PROMPT_STORAGE_KEY = "journal_prompt_state_v1";
const JOURNAL_ENTRIES_KEY = "journal_entries_v1";
const ANALYTICS_KEY = "journal_analytics_v1";
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const promptSeeds = [
  "Write about a moment you felt truly supported.",
  "Describe how love showed up for you today.",
  "How did your emotions guide your choices today?",
  "What made you smile or feel grateful today?",
  "Name one small victory you had today.",
  "What would you like to say to your future self?",
  "How did you care for your mental health today?",
  "Write about a place where you feel safe.",
  "Describe one boundary you respected today.",
  "What is one lesson you learned from a challenge?",
  "How did you express kindness today?",
  "What is one thing you want to let go of?",
  "Describe a moment when you felt strong.",
  "What made you feel hopeful today?",
  "Write about a relationship that matters to you.",
  "What did you discover about yourself today?",
  "Describe a peaceful moment from today.",
  "What emotion would you like to invite tomorrow?",
  "Write about a memory that feels warm.",
  "How did you practice self-care today?",
];

const promptEndings = [
  "How does that feeling move through your body?",
  "What did that teach you about love?",
  "Why is that moment important to you?",
  "What do you want to remember from that experience?",
  "How can you carry that calm forward?",
  "What part of this moment surprised you?",
  "What change would make your day even better?",
  "How can you honor that feeling tomorrow?",
  "What does this emotion tell you about your needs?",
  "How can you turn this into a small action?",
  "Why does this memory matter right now?",
  "What support did you feel most grateful for?",
  "Write one sentence of encouragement to yourself.",
  "What would you say to someone else feeling this way?",
  "How did your body react to this emotion?",
  "What does this tell you about your values?",
  "How can this become part of your routine?",
  "What would make this feeling stronger next time?",
  "How does this feeling connect to your dreams?",
  "What would you like to release before sleep?",
];

const PROMPTS = Array.from({ length: 200 }, (_, index) => {
  const seed = promptSeeds[index % promptSeeds.length];
  const ending = promptEndings[index % promptEndings.length];
  return `${index + 1}. ${seed} ${ending}`;
});

const formatDate = (date: Date) => date.toISOString().split("T")[0];
const formatTime = (date: Date) => date.toTimeString().slice(0, 5);

type JournalEntry = {
  id: string;
  title: string | null;
  name: string | null;
  date: string;
  time: string;
  content: string;
  mood: number | null;
  createdAt: number;
};

export default function JournalScreen() {
  const { user } = useAuth();
  const { darkMode } = useAppTheme();
  const [entry, setEntry] = useState("");
  const [entryTitle, setEntryTitle] = useState("");
  const [entryName, setEntryName] = useState("");
  const [entryDate, setEntryDate] = useState(formatDate(new Date()));
  const [entryTime, setEntryTime] = useState(formatTime(new Date()));
  const [promptIndex, setPromptIndex] = useState(0);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [mood, setMood] = useState<number | null>(null);
  const moodOptions = [
    { value: 1, label: "Very low", icon: "sentiment-very-dissatisfied" },
    { value: 2, label: "Low", icon: "sentiment-dissatisfied" },
    { value: 3, label: "Okay", icon: "sentiment-neutral" },
    { value: 4, label: "Good", icon: "sentiment-satisfied" },
    { value: 5, label: "Great", icon: "sentiment-very-satisfied" },
  ] as const;

  const loadEntries = useCallback(async () => {
    try {
      if (user) {
        const { data, error } = await getSupabaseClient()
          .from("journal_entries")
          .select("id, title, name, entry_date, entry_time, content, mood, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });
        if (error) throw error;
        setEntries(
          (data ?? []).map((item) => ({
            id: item.id,
            title: item.title,
            name: item.name,
            date: item.entry_date,
            time: String(item.entry_time).slice(0, 5),
            content: item.content,
            mood: item.mood,
            createdAt: new Date(item.created_at).getTime(),
          })),
        );
        return;
      }

      const raw = await AsyncStorage.getItem(JOURNAL_ENTRIES_KEY);
      if (raw) {
        setEntries(JSON.parse(raw) as JournalEntry[]);
      }
    } catch (error) {
      console.error("Failed to load journal entries:", error);
      Alert.alert("Journal unavailable", "Could not load your saved entries.");
    }
  }, [user]);

  useEffect(() => {
    const loadPrompt = async () => {
      try {
        const raw = await AsyncStorage.getItem(PROMPT_STORAGE_KEY);
        const now = Date.now();
        let index = 0;
        let timestamp = now;

        if (raw) {
          const stored = JSON.parse(raw);
          if (
            typeof stored?.index === "number" &&
            typeof stored?.timestamp === "number"
          ) {
            index = stored.index;
            timestamp = stored.timestamp;
          }
        }

        if (now - timestamp >= MS_PER_DAY) {
          index = (index + 1) % PROMPTS.length;
          timestamp = now;
          await AsyncStorage.setItem(
            PROMPT_STORAGE_KEY,
            JSON.stringify({ index, timestamp }),
          );
        } else if (!raw) {
          await AsyncStorage.setItem(
            PROMPT_STORAGE_KEY,
            JSON.stringify({ index, timestamp }),
          );
        }

        setPromptIndex(index);
      } catch (error) {
        console.warn("Failed to load journal prompt", error);
      }
    };

    loadPrompt();
    void loadEntries();
  }, [loadEntries]);

  const handleSetNow = () => {
    const now = new Date();
    setEntryDate(formatDate(now));
    setEntryTime(formatTime(now));
  };

  const saveEntry = async () => {
    if (!entry.trim()) {
      Alert.alert("Empty entry", "Please write something before saving.");
      return;
    }

    const newEntry: JournalEntry = {
      id: `${Date.now()}`,
      title: entryTitle || null,
      name: entryName || null,
      date: entryDate,
      time: entryTime,
      content: entry,
      mood: mood,
      createdAt: Date.now(),
    };

    try {
      let savedEntry = newEntry;
      if (user) {
        const { data, error } = await getSupabaseClient()
          .from("journal_entries")
          .insert({
            user_id: user.id,
            title: newEntry.title,
            name: newEntry.name,
            entry_date: newEntry.date,
            entry_time: newEntry.time,
            content: newEntry.content,
            mood: newEntry.mood,
          })
          .select("id, created_at")
          .single();
        if (error) throw error;
        savedEntry = {
          ...newEntry,
          id: data.id,
          createdAt: new Date(data.created_at).getTime(),
        };
      } else {
        const updated = [newEntry, ...entries];
        await AsyncStorage.setItem(JOURNAL_ENTRIES_KEY, JSON.stringify(updated));
      }
      const updated = [savedEntry, ...entries];
      setEntries(updated);
      setEntry("");
      setEntryTitle("");
      setEntryName("");
      setMood(null);
      logAnalyticsEvent("journal_entry_saved", { id: savedEntry.id });
      Alert.alert("Saved", "Your journal entry was saved.");
    } catch (error) {
      console.warn("Failed to save entry", error);
      Alert.alert("Save failed", "Could not save your entry.");
    }
  };

  const deleteEntry = async (id: string) => {
    try {
      if (user) {
        const { error } = await getSupabaseClient()
          .from("journal_entries")
          .delete()
          .eq("id", id)
          .eq("user_id", user.id);
        if (error) throw error;
      } else {
        const filtered = entries.filter((entry) => entry.id !== id);
        await AsyncStorage.setItem(JOURNAL_ENTRIES_KEY, JSON.stringify(filtered));
      }
      const filtered = entries.filter((e) => e.id !== id);
      setEntries(filtered);
      logAnalyticsEvent("journal_entry_deleted", { id });
    } catch (error) {
      console.error("Failed to delete journal entry:", error);
      Alert.alert("Delete failed", "Could not delete the journal entry.");
    }
  };

  const exportEntries = async () => {
    try {
      const payload = JSON.stringify(entries, null, 2);
      // Use share to export JSON string
      // fallback to print if Share isn't available
      const { Share } = await import("react-native");
      try {
        await Share.share({ message: payload, title: "Journal Export" } as any);
      } catch {
        await Print.printAsync({ html: `<pre>${payload.replace(/</g, "&lt;")}</pre>` });
      }
    } catch (error) {
      console.warn("Export failed", error);
      Alert.alert("Export failed", "Could not export entries.");
    }
  };

  const logAnalyticsEvent = async (event: string, data?: any) => {
    try {
      const raw = await AsyncStorage.getItem(ANALYTICS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      list.unshift({ event, data, ts: Date.now() });
      // keep small
      await AsyncStorage.setItem(ANALYTICS_KEY, JSON.stringify(list.slice(0, 200)));
    } catch (e) {
      // noop
    }
  };

  const computeStats = () => {
    const total = entries.length;
    const moods = entries.map((e) => (typeof e.mood === "number" ? e.mood : null)).filter(Boolean) as number[];
    const avgMood = moods.length ? Math.round((moods.reduce((a,b)=>a+b,0)/moods.length)*10)/10 : null;
    // streak: consecutive days ending today with entries
    const daysWithEntry = new Set(entries.map((e) => e.date));
    let streak = 0;
    const today = new Date();
    for (let i = 0; i < 365; i++) {
      const d = new Date(today.getTime() - i * MS_PER_DAY);
      const key = formatDate(d);
      if (daysWithEntry.has(key)) streak++; else break;
    }
    return { total, avgMood, streak };
  };

  const handlePrint = async () => {
    if (!entry.trim()) {
      Alert.alert(
        "Nothing to print",
        "Please write something before printing.",
      );
      return;
    }

    const safeTitle = entryTitle || "Journal Entry";
    const safeName = entryName || "Anonymous";
    const html = `
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${safeTitle}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #111827; }
            h1 { color: #ff4e8a; }
            p { line-height: 1.6; }
            .entry-body { white-space: pre-wrap; margin-top: 18px; }
            .meta { margin-bottom: 12px; }
            .meta strong { color: #933c68; }
            hr { border: 0; border-top: 1px solid #ffb7d7; margin: 18px 0; }
          </style>
        </head>
        <body>
          <h1>${safeTitle}</h1>
          <div class="meta"><strong>Name:</strong> ${safeName}</div>
          <div class="meta"><strong>Date:</strong> ${entryDate}</div>
          <div class="meta"><strong>Time:</strong> ${entryTime}</div>
          <hr />
          <div class="entry-body">${entry.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br />")}</div>
        </body>
      </html>
    `;

    try {
      await Print.printAsync({ html });
    } catch (error) {
      Alert.alert("Print failed", String(error));
    }
  };

  return (
    <ThemedView style={[styles.container, darkMode && styles.containerDark]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.heroCard}>
            <ThemedText type="title" style={styles.heroTitle}>
              Journal
            </ThemedText>
            <ThemedText type="subtitle" style={styles.heroSubtitle}>
              Capture your feelings, memories, love, goals, and Sikio chart
              notes in a calm space.
            </ThemedText>
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaField}>
              <ThemedText type="defaultSemiBold" style={styles.metaLabel}>
                Entry title
              </ThemedText>
              <TextInput
                style={[styles.metaInput, darkMode && styles.metaInputDark]}
                placeholder="My love note"
                placeholderTextColor="#B19BBF"
                value={entryTitle}
                onChangeText={setEntryTitle}
              />
            </View>
            <View style={styles.metaField}>
              <ThemedText type="defaultSemiBold" style={styles.metaLabel}>
                Your name
              </ThemedText>
              <TextInput
                style={[styles.metaInput, darkMode && styles.metaInputDark]}
                placeholder="Your name"
                placeholderTextColor="#B19BBF"
                value={entryName}
                onChangeText={setEntryName}
              />
            </View>
          </View>

          <View style={styles.dateRow}>
            <View style={styles.dateField}>
              <ThemedText type="defaultSemiBold" style={styles.metaLabel}>
                Date
              </ThemedText>
              <TextInput
                style={styles.metaInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#B19BBF"
                value={entryDate}
                onChangeText={setEntryDate}
              />
            </View>
            <View style={styles.dateField}>
              <ThemedText type="defaultSemiBold" style={styles.metaLabel}>
                Time
              </ThemedText>
              <TextInput
                style={styles.metaInput}
                placeholder="HH:MM"
                placeholderTextColor="#B19BBF"
                value={entryTime}
                onChangeText={setEntryTime}
              />
            </View>
          </View>

          <TouchableOpacity style={styles.nowButton} onPress={handleSetNow}>
            <ThemedText style={styles.nowButtonText}>
              Set current date/time
            </ThemedText>
          </TouchableOpacity>

          <View style={[styles.promptCard, darkMode && styles.promptCardDark]}>
            <View style={styles.promptHeaderRow}>
              <ThemedText type="defaultSemiBold" style={styles.promptTitle}>
                Daily prompt
              </ThemedText>
              <ThemedText style={styles.promptNumber}>
                {promptIndex + 1} / {PROMPTS.length}
              </ThemedText>
            </View>
            <ThemedText style={styles.promptText}>
              {PROMPTS[promptIndex]}
            </ThemedText>
          </View>

          <View style={[styles.moodRow, darkMode && styles.moodRowDark]}>
            <ThemedText style={[styles.moodLabel, darkMode && styles.moodLabelDark]}>How are you feeling?</ThemedText>
            <View style={styles.moodButtons}>
              {moodOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  onPress={() => setMood(option.value)}
                  style={[
                    styles.moodButton,
                    mood === option.value && styles.moodButtonActive,
                    darkMode && styles.moodButtonDark,
                  ]}
                  accessibilityLabel={`Select mood ${option.value} out of 5`}
                  accessibilityRole="button"
                >
                  <MaterialIcons
                    name={option.icon}
                    size={24}
                    color={mood === option.value ? "#ffffff" : darkMode ? "#e5e7eb" : "#6b7280"}
                  />
                  <ThemedText
                    style={[
                      styles.moodText,
                      mood === option.value && styles.moodTextActive,
                      darkMode && styles.moodTextDark,
                    ]}
                  >
                    {option.label}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
            <ThemedText style={[styles.moodValue, darkMode && styles.moodValueDark]}>
              {mood ? `Selected mood: ${mood}/5` : "Tap a mood to rate your day"}
            </ThemedText>
          </View>

          <TextInput
            style={[styles.input, darkMode && styles.inputDark]}
            multiline
            placeholder="Start writing here..."
            placeholderTextColor="#B19BBF"
            value={entry}
            onChangeText={setEntry}
            textAlignVertical="top"
            numberOfLines={14}
          />
          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.saveButton} onPress={saveEntry}>
              <ThemedText style={styles.saveButtonText}>Save Entry</ThemedText>
            </TouchableOpacity>
            <TouchableOpacity style={styles.printButton} onPress={handlePrint}>
              <ThemedText style={styles.printButtonText}>Print / Save PDF</ThemedText>
            </TouchableOpacity>
            <TouchableOpacity style={styles.exportButton} onPress={exportEntries}>
              <ThemedText style={styles.exportButtonText}>Export JSON</ThemedText>
            </TouchableOpacity>
          </View>

          {entries.length > 0 && (
            <View style={styles.entriesList}>
              <ThemedText type="defaultSemiBold">Recent entries</ThemedText>
              {entries.map((e) => (
                <View key={e.id} style={styles.entryRow}>
                  <View style={{flex:1}}>
                    <ThemedText style={styles.entryTitle}>{e.title || "Untitled"}</ThemedText>
                    <ThemedText style={styles.entryMeta}>{e.date} {e.time} • Mood {e.mood ?? "-"}</ThemedText>
                    <ThemedText numberOfLines={2} style={styles.entryPreview}>{e.content}</ThemedText>
                  </View>
                  <TouchableOpacity onPress={() => deleteEntry(e.id)} style={styles.deleteButton}>
                    <ThemedText style={styles.deleteText}>Delete</ThemedText>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <View style={styles.footerCard}>
            <ThemedText style={styles.footerText}>
              Tip: Use your journal to express gratitude, love, creative ideas,
              or a breakthrough moment.
            </ThemedText>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  containerDark: {
    backgroundColor: "#111827",
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 32,
    gap: 18,
  },
  heroCard: {
    backgroundColor: "#ff4e8a",
    borderRadius: 28,
    padding: 24,
    shadowColor: "#ff4e8a",
    shadowOpacity: 0.2,
    shadowRadius: 22,
    elevation: 8,
  },
  heroTitle: {
    color: "#fff",
    marginBottom: 10,
    fontSize: 30,
  },
  heroSubtitle: {
    color: "rgba(255,255,255,0.92)",
    lineHeight: 24,
  },
  metaRow: {
    flexDirection: "row",
    gap: 14,
  },
  metaField: {
    flex: 1,
  },
  metaLabel: {
    color: "#933c68",
    marginBottom: 8,
  },
  metaInput: {
    borderWidth: 1,
    borderColor: "#ffd6eb",
    borderRadius: 18,
    padding: 14,
    backgroundColor: "#fff7fb",
    color: "#111827",
  },
  metaInputDark: {
    backgroundColor: "#1f2937",
    borderColor: "#374151",
    color: "#f3f4f6",
  },
  dateRow: {
    flexDirection: "row",
    gap: 14,
  },
  dateField: {
    flex: 1,
  },
  nowButton: {
    alignSelf: "flex-start",
    backgroundColor: "#fff4f8",
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: "#ffb7d7",
  },
  nowButtonText: {
    color: "#ff4e8a",
    fontWeight: "600",
  },
  promptCard: {
    backgroundColor: "#fff",
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: "#ff8fbd",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 8,
  },
  promptCardDark: {
    backgroundColor: "#1f2937",
    borderColor: "#374151",
  },
  promptHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  promptTitle: {
    marginBottom: 10,
    color: "#111827",
  },
  promptNumber: {
    color: "#ff4e8a",
    fontWeight: "700",
  },
  promptText: {
    color: "#4b5563",
    lineHeight: 24,
  },
  input: {
    minHeight: 250,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#ffdfec",
    padding: 20,
    backgroundColor: "#fff7fb",
    fontSize: 16,
    color: "#111827",
  },
  inputDark: {
    backgroundColor: "#1f2937",
    borderColor: "#374151",
    color: "#f3f4f6",
  },
  printButton: {
    backgroundColor: "#ff4e8a",
    borderRadius: 24,
    paddingVertical: 16,
    alignItems: "center",
  },
  printButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
  exportButton: {
    backgroundColor: "#6b7280",
    borderRadius: 24,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: "center",
    marginLeft: 10,
  },
  exportButtonText: {
    color: "#fff",
    fontWeight: "600",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  saveButton: {
    backgroundColor: "#2dd4bf",
    borderRadius: 24,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  saveButtonText: {
    color: "#064e3b",
    fontWeight: "700",
  },
  moodRow: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#f4e7ef",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  moodRowDark: {
    backgroundColor: "#1f2937",
    borderColor: "#374151",
  },
  moodLabel: {
    marginBottom: 8,
    color: "#111827",
    fontWeight: "600",
  },
  moodLabelDark: {
    color: "#f3f4f6",
  },
  moodButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
  },
  moodButton: {
    flex: 1,
    minWidth: 58,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 8,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff4f8",
    borderWidth: 1,
    borderColor: "#ffe6f1",
  },
  moodButtonDark: {
    backgroundColor: "#0f172a",
    borderColor: "#374151",
  },
  moodButtonActive: {
    backgroundColor: "#ff4e8a",
    borderColor: "#ff4e8a",
  },
  moodText: {
    fontSize: 11,
    marginTop: 4,
    color: "#4b5563",
    fontWeight: "600",
  },
  moodTextDark: {
    color: "#e5e7eb",
  },
  moodTextActive: {
    color: "#ffffff",
  },
  moodValue: {
    color: "#6b7280",
    marginTop: 4,
  },
  moodValueDark: {
    color: "#d1d5db",
  },
  entriesList: {
    marginTop: 14,
    gap: 10,
  },
  entryRow: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fff4f8",
  },
  entryTitle: {
    fontWeight: "700",
  },
  entryMeta: {
    color: "#6b7280",
    fontSize: 12,
  },
  entryPreview: {
    color: "#374151",
    marginTop: 6,
  },
  deleteButton: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  deleteText: {
    color: "#ef4444",
    fontWeight: "700",
  },
  footerCard: {
    marginTop: 6,
    backgroundColor: "#fff4f8",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "#ffe6f1",
  },
  footerText: {
    color: "#6b7280",
    lineHeight: 22,
  },
});
