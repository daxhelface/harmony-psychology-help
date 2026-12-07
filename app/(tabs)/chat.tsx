import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useEffect, useRef, useState } from "react";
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
import { getCountryName } from "@/constants/countries";

type Message = {
  id: string;
  senderId: string;
  sender?: string;
  text: string;
  time: string;
  read: boolean;
  readAt?: string;
  isDelivered?: boolean;
};

type Doctor = {
  id: string;
  name: string;
  email: string;
  specialty?: string;
  countryCode: string;
};

export default function ChatScreen() {
  const { user, profile } = useAuth();
  const { darkMode } = useAppTheme();
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState("");
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const selectedDoctor =
    doctors.find((doctor) => doctor.id === selectedDoctorId) ?? null;

  useEffect(() => {
    if (!user) {
      return;
    }

    const supabase = getSupabaseClient();
    const countryCode = profile?.countryCode;
    let active = true;
    const loadDoctors = async () => {
      if (!countryCode) {
        setDoctors([]);
        setSelectedDoctorId("");
        setMessages([]);
        setLoadingMessages(false);
        return;
      }
      setLoadingMessages(true);
      const { data, error } = await supabase
        .from("doctors")
        .select("id, email, display_name, specialty, country_code")
        .eq("active", true)
        .eq("country_code", countryCode)
        .order("display_name", { ascending: true });
      if (error) throw error;
      if (!active) return;
      const activeDoctors: Doctor[] = (data ?? []).map((doctor) => ({
        id: doctor.id,
        name: doctor.display_name || "Doctor",
        email: doctor.email || "",
        specialty: doctor.specialty || "",
        countryCode: doctor.country_code,
      }));
        setDoctors(activeDoctors);
        if (activeDoctors.length === 0) {
          setMessages([]);
          setLoadingMessages(false);
        }
        setSelectedDoctorId((current) =>
          activeDoctors.some((doctor) => doctor.id === current)
            ? current
            : activeDoctors[0]?.id ?? "",
        );
    };
    void loadDoctors().catch((error: unknown) => {
      console.error("Failed to load available doctors:", error);
      if (!active) return;
      setDoctors([]);
      setSelectedDoctorId("");
      setMessages([]);
      setLoadingMessages(false);
      Alert.alert(
        "Unable to load doctors",
        error instanceof Error ? error.message : "Please try again later.",
      );
    });
    const channel = supabase
      .channel(`active-doctors-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "doctors" },
        () => {
          void loadDoctors().catch((error: unknown) =>
            console.error("Failed to refresh available doctors:", error),
          );
        },
      )
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [user, profile?.countryCode]);

  useEffect(() => {
    // Auto-scroll to bottom when messages change
    if (messages.length > 0 && scrollViewRef.current) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  useEffect(() => {
    if (!user || !selectedDoctor) {
      return;
    }

    const supabase = getSupabaseClient();
    const userConversationId = `${user.id}_${selectedDoctor.id}`;
    let active = true;
    const loadMessages = async (showLoading = false) => {
      try {
        const { error: conversationError } = await supabase
          .from("conversations")
          .upsert(
            {
              id: userConversationId,
              user_id: user.id,
              doctor_id: selectedDoctor.id,
            },
            { onConflict: "id", ignoreDuplicates: true },
          );
        if (conversationError) throw conversationError;
        if (!active) return;
        if (showLoading) setLoadingMessages(true);

        const { data, error } = await supabase
          .from("messages")
          .select("id, sender_id, sender, text, read, read_at, created_at")
          .eq("conversation_id", userConversationId)
          .order("created_at", { ascending: true });
        if (error) throw error;
        if (!active) return;

        const newMessages: Message[] = (data ?? []).map((message) => ({
          id: message.id,
          senderId: message.sender_id,
          sender: message.sender,
          text: message.text || "",
          read: message.read,
          readAt: message.read_at
            ? new Date(message.read_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
            : undefined,
          isDelivered: true,
          time: new Date(message.created_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        }));
        setMessages(newMessages);
        setLoadingMessages(false);

        const unreadIds = (data ?? [])
          .filter((message) => message.sender_id === selectedDoctor.id && !message.read)
          .map((message) => message.id);
        if (unreadIds.length) {
          const { error: readError } = await supabase
            .from("messages")
            .update({ read: true, read_at: new Date().toISOString() })
            .in("id", unreadIds);
          if (readError) throw readError;
        }
      } catch (error) {
        console.error("Could not load doctor conversation:", error);
        Alert.alert(
          "Unable to load chat",
          error instanceof Error ? error.message : "Please try again later.",
        );
        if (active) {
          setMessages([]);
          setLoadingMessages(false);
        }
      }
    };

    void loadMessages(true);
    const channel = supabase
      .channel(`messages-${userConversationId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${userConversationId}`,
        },
        () => void loadMessages(),
      )
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [user, selectedDoctor]);

  const handleSend = async () => {
    if (!messageText.trim()) return;
    if (!user || !selectedDoctor) {
      Alert.alert("Select a doctor", "Choose a doctor before sending a message.");
      return;
    }

    const doctorId = selectedDoctor.id;
    const conversationId = `${user.id}_${doctorId}`;
    const text = messageText.trim();
    let optimisticId: string | null = null;

    try {
      const supabase = getSupabaseClient();
      if (editingId) {
        const { error } = await supabase
          .from("messages")
          .update({
            text,
            edited: true,
            edited_at: new Date().toISOString(),
          })
          .eq("id", editingId)
          .eq("sender_id", user.id);
        if (error) throw error;
        setEditingId(null);
      } else {
        const now = new Date();
        optimisticId = `temp_${now.getTime()}`;
        setMessages((prev) => [
          ...prev,
          {
            id: optimisticId!,
            senderId: user.id,
            text,
            time: now.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            read: false,
            isDelivered: false,
          },
        ]);

        const nowIso = now.toISOString();
        const { error: conversationError } = await supabase
          .from("conversations")
          .update({ last_message: text, updated_at: nowIso })
          .eq("id", conversationId);
        if (conversationError) throw conversationError;

        const { data: sentMessage, error } = await supabase
          .from("messages")
          .insert({
            conversation_id: conversationId,
            sender: "user",
            sender_id: user.id,
            receiver_id: doctorId,
            text,
          })
          .select("id")
          .single();
        if (error) throw error;

        setMessages((prev) =>
          prev.map((message) =>
            message.id === optimisticId
              ? { ...message, id: sentMessage.id }
              : message,
          ),
        );
      }
      setMessageText("");
    } catch (error) {
      console.error("Error sending message:", error);
      Alert.alert(
        "Message failed",
        error instanceof Error ? error.message : "Please try again.",
      );
      if (optimisticId) {
        setMessages((prev) => prev.filter((message) => message.id !== optimisticId));
      }
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    Alert.alert("Delete Message", "Una uhakika unataka kuondoa ujumbe huu?", [
      { text: "Cancel", onPress: () => {}, style: "cancel" },
      {
        text: "Delete",
        onPress: async () => {
          try {
            if (!user) throw new Error("You must be signed in to delete messages.");
            const { error } = await getSupabaseClient()
              .from("messages")
              .update({ text: "[Message deleted]", deleted: true })
              .eq("id", messageId)
              .eq("sender_id", user.id);
            if (error) throw error;
          } catch (error) {
            Alert.alert(
              "Error",
              "Sikuweza kuondoa ujumbe: " +
                (error instanceof Error ? error.message : "Please try again."),
            );
          }
        },
        style: "destructive",
      },
    ]);
  };

  const handleEditMessage = (message: Message) => {
    setEditingId(message.id);
    setMessageText(message.text);
  };

  return (
    <ThemedView style={[styles.container, darkMode && styles.containerDark]}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.doctorSelector}>
          <ThemedText style={styles.doctorSelectorTitle}>
            Choose a support doctor
          </ThemedText>
          {doctors.length === 0 ? (
            <ThemedText style={styles.noDoctorsText}>
              {!profile?.countryCode
                ? "Choose your country in Profile to find a support doctor."
                : `No doctors are available in ${getCountryName(profile.countryCode)} yet. Please check back soon.`}
            </ThemedText>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.doctorList}
            >
              {doctors.map((doctor) => {
                const isSelected = doctor.id === selectedDoctor?.id;
                return (
                  <TouchableOpacity
                    key={doctor.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      setMessages([]);
                      setLoadingMessages(true);
                      setSelectedDoctorId(doctor.id);
                    }}
                    style={[
                      styles.doctorChip,
                      darkMode && styles.doctorChipDark,
                      isSelected && styles.doctorChipSelected,
                    ]}
                  >
                    <ThemedText
                      style={[
                        styles.doctorChipText,
                        isSelected && styles.doctorChipTextSelected,
                      ]}
                    >
                      {doctor.name}
                    </ThemedText>
                    {!!doctor.specialty && (
                      <ThemedText
                        style={[
                          styles.doctorChipSpecialty,
                          isSelected && styles.doctorChipTextSelected,
                        ]}
                      >
                        {doctor.specialty}
                      </ThemedText>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>
        <View style={[styles.headerCard, darkMode && styles.headerCardDark]}>
          <View style={styles.avatarCircle}>
            <ThemedText style={styles.avatarEmoji}>🩺</ThemedText>
          </View>
          <View style={styles.headerText}>
            <ThemedText type="title" style={styles.headerTitle}>
              {selectedDoctor ? `Dr. ${selectedDoctor.name}` : "Doctor Support"}
            </ThemedText>
            <ThemedText style={styles.headerSubtitle}>
              {selectedDoctor?.specialty ||
                "Chat with a healthcare professional"}
            </ThemedText>
          </View>
        </View>

        <ScrollView
          ref={scrollViewRef}
          style={{ flex: 1 }}
          contentContainerStyle={styles.chatContent}
          scrollEventThrottle={16}
        >
          {loadingMessages ? (
            <ThemedText style={styles.noMessagesText}>
              Loading messages...
            </ThemedText>
          ) : !selectedDoctor ? (
            <ThemedText style={styles.noMessagesText}>
              Choose an available doctor to start a conversation.
            </ThemedText>
          ) : (
            messages.map((message) => {
              const isUserMessage = message.senderId === user?.id;
              const isDoctorMessage = !isUserMessage;

              return (
                <View
                  key={message.id}
                  style={
                    isDoctorMessage
                      ? styles.messageRowDoctor
                      : styles.messageRowUser
                  }
                >
                  {!isDoctorMessage && (
                    <View style={styles.messageActionsContainer}>
                      <TouchableOpacity
                        onPress={() => handleEditMessage(message)}
                        style={styles.actionButton}
                      >
                        <MaterialIcons name="edit" size={16} color="#ff4e8a" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDeleteMessage(message.id)}
                        style={styles.actionButton}
                      >
                        <MaterialIcons
                          name="delete"
                          size={16}
                          color="#ff4e8a"
                        />
                      </TouchableOpacity>
                    </View>
                  )}
                  <View
                    style={
                      isDoctorMessage
                        ? [styles.bubbleDoctor, darkMode && styles.bubbleDoctorDark]
                        : styles.bubbleUser
                    }
                  >
                    <ThemedText
                      style={
                        isDoctorMessage
                          ? [styles.messageText, darkMode && styles.messageTextDark]
                          : styles.messageTextUser
                      }
                    >
                      {message.text}
                    </ThemedText>
                    <View style={styles.messageFooter}>
                      <ThemedText
                        style={
                          isDoctorMessage
                            ? styles.messageTime
                            : styles.messageTimeUser
                        }
                      >
                        {message.time}
                      </ThemedText>
                      {!isDoctorMessage && (
                        <View style={styles.statusIndicator}>
                          {!message.isDelivered ? (
                            <View style={[styles.statusDot, styles.dotWhite]} />
                          ) : !message.read ? (
                            <View style={[styles.statusDot, styles.dotGrey]} />
                          ) : (
                            <View style={[styles.statusDot, styles.dotGreen]} />
                          )}
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        <View style={[styles.inputBar, darkMode && styles.inputBarDark]}>
          <TextInput
            style={[styles.input, darkMode && styles.inputDark]}
            placeholder={
              selectedDoctor
                ? "Type your message..."
                : "Choose your country and a doctor first"
            }
            placeholderTextColor="#999"
            value={messageText}
            onChangeText={setMessageText}
            maxLength={5000}
            multiline
            editable={!!selectedDoctor}
          />
          {editingId && (
            <TouchableOpacity
              style={[styles.sendButton, { backgroundColor: "#7A4E9F" }]}
              onPress={() => {
                setEditingId(null);
                setMessageText("");
              }}
            >
              <MaterialIcons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.sendButton, !messageText.trim() && { opacity: 0.6 }]}
            onPress={handleSend}
            disabled={!messageText.trim() || !selectedDoctor}
          >
            <MaterialIcons
              name={editingId ? "check" : "send"}
              size={24}
              color="#fff"
            />
          </TouchableOpacity>
        </View>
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
  doctorSelector: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  doctorSelectorTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
  },
  doctorList: {
    gap: 8,
    paddingBottom: 4,
  },
  doctorChip: {
    minWidth: 112,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#dbe3eb",
  },
  doctorChipDark: {
    backgroundColor: "#1f2937",
    borderColor: "#374151",
  },
  doctorChipSelected: {
    backgroundColor: "#ff4e8a",
    borderColor: "#ff4e8a",
  },
  doctorChipText: {
    fontSize: 13,
    fontWeight: "700",
  },
  doctorChipSpecialty: {
    fontSize: 11,
    opacity: 0.75,
    marginTop: 2,
  },
  doctorChipTextSelected: {
    color: "#fff",
  },
  noDoctorsText: {
    fontSize: 13,
    opacity: 0.75,
    marginBottom: 4,
  },
  headerCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    margin: 20,
    marginBottom: 10,
    borderRadius: 30,
    backgroundColor: "#ff4e8a",
    shadowColor: "#ff4e8a",
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
  },
  headerCardDark: {
    backgroundColor: "#3b3b5f",
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  avatarEmoji: {
    fontSize: 28,
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 6,
  },
  headerSubtitle: {
    color: "rgba(255,255,255,0.92)",
    lineHeight: 20,
    marginBottom: 8,
  },
  debugText: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 12,
    lineHeight: 18,
  },
  chatContent: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
  },
  messageRowDoctor: {
    alignItems: "flex-start",
    alignSelf: "flex-start",
    width: "auto",
  },
  messageRowUser: {
    alignItems: "flex-end",
    alignSelf: "flex-end",
    width: "auto",
    marginRight: 8,
  },
  messageActionsContainer: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
    marginRight: 8,
  },
  actionButton: {
    padding: 6,
    borderRadius: 12,
    backgroundColor: "#ffe0e9",
    justifyContent: "center",
    alignItems: "center",
  },
  actionButtonText: {
    fontSize: 14,
    color: "#ff4e8a",
  },
  noMessagesText: {
    textAlign: "center",
    color: "#7A4E9F",
    marginVertical: 24,
    fontSize: 16,
  },
  bubbleDoctor: {
    backgroundColor: "#fff4f8",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 20,
    padding: 16,
    maxWidth: "84%",
    borderColor: "#ff8fbd",
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  bubbleDoctorDark: {
    backgroundColor: "#1f2937",
    borderColor: "#374151",
  },
  bubbleUser: {
    backgroundColor: "#ff4e8a",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 4,
    padding: 16,
    maxWidth: "84%",
    shadowColor: "#ff4e8a",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  messageText: {
    color: "#111827",
    lineHeight: 22,
    fontSize: 15,
  },
  messageTextDark: {
    color: "#f3f4f6",
  },
  messageTextUser: {
    color: "#fff",
    lineHeight: 22,
    fontSize: 15,
  },
  messageTime: {
    marginTop: 8,
    color: "#6b7280",
    fontSize: 12,
    textAlign: "right",
  },
  messageTimeUser: {
    marginTop: 8,
    color: "rgba(255,255,255,0.8)",
    fontSize: 11,
    textAlign: "right",
  },
  messageFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginTop: 6,
    gap: 6,
  },
  statusIndicator: {
    justifyContent: "center",
    alignItems: "center",
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotWhite: {
    backgroundColor: "#d1d5db",
  },
  dotGrey: {
    backgroundColor: "#9ca3af",
  },
  dotGreen: {
    backgroundColor: "#10b981",
  },
  inputBar: {
    backgroundColor: "#ffffff",
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-end",
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 10,
  },
  inputBarDark: {
    backgroundColor: "#0f172a",
    borderTopColor: "#374151",
  },
  input: {
    flex: 1,
    minHeight: 50,
    maxHeight: 120,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#ffd6eb",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff7fb",
    color: "#111827",
    fontSize: 15,
  },
  inputDark: {
    backgroundColor: "#1f2937",
    borderColor: "#374151",
    color: "#f3f4f6",
  },
  sendButton: {
    backgroundColor: "#ff4e8a",
    borderRadius: 25,
    width: 50,
    height: 50,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#ff4e8a",
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
});
