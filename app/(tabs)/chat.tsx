import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useEffect, useRef, useState } from "react";
import {
    Alert,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import * as Clipboard from "expo-clipboard";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useAuth } from "@/contexts/AuthContext";
import { useAppTheme } from "@/contexts/ThemeContext";
import { getSupabaseClient } from "@/supabaseClient";
import { getCountryName } from "@/constants/countries";
import {
  chatKeyPairFromPrivateKey,
  decryptChatMessage,
  encryptChatMessage,
  generateChatKeyPair,
  isEncryptedChatMessage,
} from "@/utils/chat-crypto.mjs";
import {
  getChatPrivateKey,
  getChatRandomBytes,
  isChatRecoveryKeySaved,
  markChatRecoveryKeySaved,
  storeChatPrivateKey,
} from "@/utils/chat-key-store";

type Message = {
  id: string;
  senderId: string;
  sender?: string;
  text: string;
  time: string;
  read: boolean;
  readAt?: string;
  isDelivered?: boolean;
  isEncrypted: boolean;
  encryptionError?: boolean;
};

type Doctor = {
  id: string;
  name: string;
  description: string;
  photoUrl: string | null;
  publicKey: string;
  specialty: string;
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
  const [encryptionKey, setEncryptionKey] = useState<{
    publicKey: string;
    privateKey: string;
  } | null>(null);
  const [keySetupLoading, setKeySetupLoading] = useState(true);
  const [keyDialog, setKeyDialog] = useState<"recovery" | "restore" | null>(null);
  const [recoveryKey, setRecoveryKey] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [encryptionError, setEncryptionError] = useState("");
  const [restoringKey, setRestoringKey] = useState(false);
  const selectedDoctor =
    doctors.find((doctor) => doctor.id === selectedDoctorId) ?? null;

  useEffect(() => {
    if (!user) {
      setEncryptionKey(null);
      setKeyDialog(null);
      setKeySetupLoading(false);
      setDoctors([]);
      setSelectedDoctorId("");
      setMessages([]);
      return;
    }

    let active = true;
    setEncryptionKey(null);
    setKeySetupLoading(true);
    setKeyDialog(null);
    setEncryptionError("");
    setMessages([]);
    setSelectedDoctorId("");
    const initializeEncryptionKey = async () => {
      try {
        const supabase = getSupabaseClient();
        const { data: keyRecord, error: keyError } = await supabase
          .from("chat_public_keys")
          .select("public_key")
          .eq("user_id", user.id)
          .maybeSingle();
        if (keyError) throw keyError;

        const storedPrivateKey = await getChatPrivateKey(user.id);
        if (!storedPrivateKey && keyRecord) {
          if (active) {
            setKeyDialog("restore");
            setKeySetupLoading(false);
          }
          return;
        }

        const keyPair = storedPrivateKey
          ? chatKeyPairFromPrivateKey(storedPrivateKey)
          : await generateChatKeyPair(getChatRandomBytes);
        if (keyRecord && keyRecord.public_key !== keyPair.publicKey) {
          throw new Error(
            "The saved device key does not match your account. Restore the recovery key.",
          );
        }

        if (!storedPrivateKey) {
          await storeChatPrivateKey(user.id, keyPair.privateKey);
        }
        if (!keyRecord) {
          const { error: saveKeyError } = await supabase
            .from("chat_public_keys")
            .upsert(
              { user_id: user.id, public_key: keyPair.publicKey },
              { onConflict: "user_id" },
            );
          if (saveKeyError) throw saveKeyError;
        }

        if (!active) return;
        setEncryptionKey(keyPair);
        const recoverySaved = await isChatRecoveryKeySaved(user.id);
        if (!recoverySaved) {
          setRecoveryKey(keyPair.privateKey);
          setKeyDialog("recovery");
        }
        setKeySetupLoading(false);
      } catch (error) {
        console.error("Could not initialize end-to-end chat encryption:", error);
        if (!active) return;
        const message =
          error instanceof Error
            ? error.message
            : "Secure chat could not be initialized.";
        if (message.includes("saved device key does not match")) {
          setEncryptionError(message);
          setKeyDialog("restore");
          setKeySetupLoading(false);
          return;
        }
        setEncryptionError(message);
        setKeySetupLoading(false);
        Alert.alert(
          "Secure chat unavailable",
          error instanceof Error ? error.message : "Please try again later.",
        );
      }
    };
    void initializeEncryptionKey();

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const supabase = getSupabaseClient();
    const countryCode = profile?.countryCode;
    let active = true;
    const loadDoctors = async () => {
      if (!countryCode) {
        setDoctors([]);
        setSelectedDoctorId("");
        setLoadingMessages(false);
        return;
      }

      const { data, error } = await supabase
        .from("doctors")
        .select("id, display_name, specialty, description, country_code, photo_url")
        .eq("active", true)
        .eq("country_code", countryCode)
        .order("display_name", { ascending: true });
      if (error) throw error;
      const rows = data ?? [];
      const doctorIds = rows.map((doctor) => doctor.id);
      const publicKeysByUserId = new Map<string, string>();
      if (doctorIds.length) {
        const { data: keys, error: keysError } = await supabase
          .from("chat_public_keys")
          .select("user_id, public_key")
          .in("user_id", doctorIds);
        if (keysError) throw keysError;
        for (const key of keys ?? []) {
          publicKeysByUserId.set(key.user_id, key.public_key);
        }
      }

      const availableDoctors: Doctor[] = [];
      for (const doctor of rows) {
        const publicKey = publicKeysByUserId.get(doctor.id);
        if (!publicKey) continue;

        let photoUrl: string | null = null;
        if (doctor.photo_url) {
          const { data: signedPhoto, error: photoError } = await supabase.storage
            .from("profile-photos")
            .createSignedUrl(doctor.photo_url, 7 * 24 * 60 * 60);
          if (photoError) {
            console.error("Could not load a doctor profile photo:", photoError);
          } else {
            photoUrl = signedPhoto.signedUrl;
          }
        }
        availableDoctors.push({
          id: doctor.id,
          name: doctor.display_name || "Doctor",
          description: doctor.description || "",
          photoUrl,
          publicKey,
          specialty: doctor.specialty || "Support Doctor",
          countryCode: doctor.country_code,
        });
      }

      if (!active) return;
      setDoctors(availableDoctors);
      setSelectedDoctorId((current) =>
        availableDoctors.some((doctor) => doctor.id === current)
          ? current
          : availableDoctors[0]?.id ?? "",
      );
      if (availableDoctors.length === 0) setLoadingMessages(false);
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
        { event: "*", schema: "public", table: "chat_public_keys" },
        () => {
          void loadDoctors().catch((error: unknown) =>
            console.error("Failed to refresh secure doctors:", error),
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

  const handleCopyRecoveryKey = async () => {
    try {
      await Clipboard.setStringAsync(recoveryKey);
      Alert.alert("Copied", "Store this recovery key somewhere private.");
    } catch (error) {
      console.error("Could not copy the chat recovery key:", error);
      Alert.alert("Copy failed", "Select and copy the recovery key manually.");
    }
  };

  const confirmRecoveryKeySaved = async () => {
    if (!user) return;
    try {
      await markChatRecoveryKeySaved(user.id);
      setKeyDialog(null);
      setRecoveryKey("");
      setEncryptionError("");
    } catch (error) {
      console.error("Could not save chat recovery confirmation:", error);
      Alert.alert("Could not continue", "Please try again.");
    }
  };

  const restoreChatKey = async () => {
    if (!user) return;
    setRestoringKey(true);
    setEncryptionError("");
    try {
      const restored = chatKeyPairFromPrivateKey(
        recoveryInput.replace(/\s+/g, "").toLowerCase(),
      );
      const { data: keyRecord, error: keyError } = await getSupabaseClient()
        .from("chat_public_keys")
        .select("public_key")
        .eq("user_id", user.id)
        .maybeSingle();
      if (keyError) throw keyError;
      if (!keyRecord || keyRecord.public_key !== restored.publicKey) {
        throw new Error("That recovery key does not match this account.");
      }

      await storeChatPrivateKey(user.id, restored.privateKey);
      await markChatRecoveryKeySaved(user.id);
      setEncryptionKey(restored);
      setKeyDialog(null);
      setRecoveryInput("");
    } catch (error) {
      console.error("Could not restore the chat encryption key:", error);
      setEncryptionError(
        error instanceof Error ? error.message : "Could not restore the key.",
      );
    } finally {
      setRestoringKey(false);
    }
  };

  useEffect(() => {
    if (!user || !selectedDoctor || !encryptionKey || keyDialog) {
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
          .select("id, sender_id, sender, text, read, read_at, deleted, created_at")
          .eq("conversation_id", userConversationId)
          .order("created_at", { ascending: true });
        if (error) throw error;
        if (!active) return;

        const newMessages: Message[] = await Promise.all(
          (data ?? []).map(async (message) => {
            const encrypted = isEncryptedChatMessage(message.text);
            let text = message.text || "";
            let encryptionError = false;
            if (message.deleted) {
              text = "Message deleted";
            } else if (encrypted) {
              try {
                text = decryptChatMessage(
                  message.text,
                  message.sender_id === user.id
                    ? encryptionKey.publicKey
                    : selectedDoctor.publicKey,
                  selectedDoctor.publicKey,
                  encryptionKey.privateKey,
                );
              } catch (error) {
                console.error("Could not decrypt a patient chat message:", error);
                text = "Unable to decrypt this message. Restore your recovery key.";
                encryptionError = true;
              }
            }
            return {
              id: message.id,
              senderId: message.sender_id,
              sender: message.sender,
              text,
              read: message.read,
              readAt: message.read_at
                ? new Date(message.read_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : undefined,
              isDelivered: true,
              isEncrypted: encrypted,
              encryptionError,
              time: new Date(message.created_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
            };
          }),
        );
        if (!active) return;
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
  }, [user, selectedDoctor, encryptionKey, keyDialog]);

  const handleSend = async () => {
    if (!messageText.trim()) return;
    if (!user || !selectedDoctor || !encryptionKey) {
      Alert.alert("Select a doctor", "Choose a doctor before sending a message.");
      return;
    }

    const doctorId = selectedDoctor.id;
    const conversationId = `${user.id}_${doctorId}`;
    const text = messageText.trim();
    let optimisticId: string | null = null;

    try {
      const supabase = getSupabaseClient();
      const encryptedText = await encryptChatMessage(
        text,
        selectedDoctor.publicKey,
        encryptionKey,
        getChatRandomBytes,
      );
      if (editingId) {
        const { error } = await supabase
          .from("messages")
          .update({
            text: encryptedText,
            edited: true,
            edited_at: new Date().toISOString(),
          })
          .eq("id", editingId)
          .eq("sender_id", user.id);
        if (error) throw error;
        setEditingId(null);
      } else {
        const now = new Date();
        const optimisticMessageId = `temp_${now.getTime()}`;
        optimisticId = optimisticMessageId;
        setMessages((prev) => [
          ...prev,
          {
            id: optimisticMessageId,
            senderId: user.id,
            text,
            time: now.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            read: false,
            isDelivered: false,
            isEncrypted: true,
          },
        ]);

        const nowIso = now.toISOString();
        const { error: conversationError } = await supabase
          .from("conversations")
          .update({ last_message: "Encrypted message", updated_at: nowIso })
          .eq("id", conversationId);
        if (conversationError) throw conversationError;

        const { data: sentMessage, error } = await supabase
          .from("messages")
          .insert({
            conversation_id: conversationId,
            sender: "user",
            sender_id: user.id,
            receiver_id: doctorId,
            text: encryptedText,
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
            if (!user || !selectedDoctor || !encryptionKey) {
              throw new Error("Secure chat is not ready.");
            }
            const encryptedText = await encryptChatMessage(
              "Message deleted",
              selectedDoctor.publicKey,
              encryptionKey,
              getChatRandomBytes,
            );
            const { error } = await getSupabaseClient()
              .from("messages")
              .update({ text: encryptedText, deleted: true })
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
    if (message.senderId !== user?.id || message.encryptionError) return;
    setEditingId(message.id);
    setMessageText(message.text);
  };

  return (
    <>
      <ThemedView style={[styles.container, darkMode && styles.containerDark]}>
        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.doctorSelector}>
            <ThemedText style={styles.doctorSelectorTitle}>
              Choose a support doctor
            </ThemedText>
            {keySetupLoading ? (
              <ThemedText style={styles.noDoctorsText}>
                Preparing secure chat...
              </ThemedText>
            ) : doctors.length === 0 ? (
              <ThemedText style={styles.noDoctorsText}>
                {!profile?.countryCode
                  ? "Choose your country in Profile to find a support doctor."
                  : `No secure doctors are available in ${getCountryName(profile.countryCode)} yet. Please check back soon.`}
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
                      accessibilityLabel={`${doctor.name}, ${doctor.specialty}`}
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
                      {doctor.photoUrl ? (
                        <Image
                          source={{ uri: doctor.photoUrl }}
                          style={styles.doctorChipPhoto}
                        />
                      ) : (
                        <View style={styles.doctorChipPhotoFallback}>
                          <MaterialIcons
                            name="medical-services"
                            size={21}
                            color={isSelected ? "#ffffff" : "#147e6b"}
                          />
                        </View>
                      )}
                      <View style={styles.doctorChipInfo}>
                        <ThemedText
                          style={[
                            styles.doctorChipText,
                            isSelected && styles.doctorChipTextSelected,
                          ]}
                        >
                          {doctor.name}
                        </ThemedText>
                        <ThemedText
                          style={[
                            styles.doctorChipSpecialty,
                            isSelected && styles.doctorChipTextSelected,
                          ]}
                        >
                          {doctor.specialty}
                        </ThemedText>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
          <View style={[styles.headerCard, darkMode && styles.headerCardDark]}>
            <View style={styles.avatarCircle}>
              {selectedDoctor?.photoUrl ? (
                <Image
                  source={{ uri: selectedDoctor.photoUrl }}
                  style={styles.doctorHeaderPhoto}
                />
              ) : (
                <MaterialIcons name="medical-services" size={29} color="#147e6b" />
              )}
            </View>
            <View style={styles.headerText}>
              <ThemedText type="title" style={styles.headerTitle}>
                {selectedDoctor ? `Dr. ${selectedDoctor.name}` : "Doctor Support"}
              </ThemedText>
              <ThemedText style={styles.headerSubtitle}>
                {selectedDoctor
                  ? `${selectedDoctor.specialty} · ${getCountryName(selectedDoctor.countryCode)}`
                  : "Chat with a healthcare professional"}
              </ThemedText>
              {!!selectedDoctor?.description && (
                <ThemedText style={styles.doctorDescription}>
                  {selectedDoctor.description}
                </ThemedText>
              )}
            </View>
          </View>
          <ThemedText style={styles.privacyNotice}>
            New messages are end-to-end encrypted. Only you and this doctor can
            read them; older messages may not be encrypted.
          </ThemedText>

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
                        isDoctorMessage || message.encryptionError
                          ? [styles.messageText, darkMode && styles.messageTextDark]
                          : styles.messageTextUser
                      }
                    >
                      {message.text}
                    </ThemedText>
                    {(!message.isEncrypted || message.encryptionError) && (
                      <ThemedText style={styles.legacyMessageNotice}>
                        {message.encryptionError
                          ? "Unable to decrypt"
                          : "Older message — not end-to-end encrypted"}
                      </ThemedText>
                    )}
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
            editable={!!selectedDoctor && !!encryptionKey && !keyDialog}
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
            style={[
              styles.sendButton,
              (!messageText.trim() || !encryptionKey || !!keyDialog) && {
                opacity: 0.6,
              },
            ]}
            onPress={handleSend}
            disabled={!messageText.trim() || !selectedDoctor || !encryptionKey || !!keyDialog}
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
      <Modal
        visible={!!keyDialog}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={styles.keyModalOverlay}>
          <View style={styles.keyModalCard}>
            <MaterialIcons name="lock" size={34} color="#147e6b" />
            {keyDialog === "recovery" ? (
              <>
                <Text style={styles.keyModalTitle}>Save your recovery key</Text>
                <Text style={styles.keyModalDescription}>
                  It is shown only on this device. Save it somewhere private to
                  restore old chats if you lose this device. Sikio-Chart cannot
                  recover it.
                </Text>
                <Text selectable style={styles.recoveryKeyText}>
                  {recoveryKey}
                </Text>
                <TouchableOpacity
                  style={styles.recoveryAction}
                  onPress={() => void handleCopyRecoveryKey()}
                >
                  <MaterialIcons name="content-copy" size={18} color="#0f6657" />
                  <Text style={styles.recoveryActionText}>Copy recovery key</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.keyPrimaryButton}
                  onPress={() => void confirmRecoveryKeySaved()}
                >
                  <Text style={styles.keyPrimaryButtonText}>
                    I saved my recovery key
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.keyModalTitle}>Restore secure chat</Text>
                <Text style={styles.keyModalDescription}>
                  Enter the recovery key you saved when secure chat was set up.
                </Text>
                <TextInput
                  value={recoveryInput}
                  onChangeText={setRecoveryInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  multiline
                  style={styles.recoveryKeyInput}
                  placeholder="64-character recovery key"
                  placeholderTextColor="#8491a3"
                />
                {!!encryptionError && (
                  <Text style={styles.encryptionError}>{encryptionError}</Text>
                )}
                <TouchableOpacity
                  style={[
                    styles.keyPrimaryButton,
                    restoringKey && styles.disabledButton,
                  ]}
                  disabled={restoringKey || !recoveryInput.trim()}
                  onPress={() => void restoreChatKey()}
                >
                  <Text style={styles.keyPrimaryButtonText}>
                    {restoringKey ? "Restoring..." : "Restore secure chat"}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </>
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
    minWidth: 190,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 11,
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
    backgroundColor: "#147e6b",
    borderColor: "#147e6b",
  },
  doctorChipPhoto: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  doctorChipPhotoFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#e5f4ef",
  },
  doctorChipInfo: {
    flex: 1,
  },
  doctorHeaderPhoto: {
    width: 64,
    height: 64,
    borderRadius: 32,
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
    borderRadius: 20,
    backgroundColor: "#f1f8f6",
    borderWidth: 1,
    borderColor: "#dcece7",
  },
  headerCardDark: {
    backgroundColor: "#3b3b5f",
    borderColor: "#374151",
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: "hidden",
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
    borderWidth: 1,
    borderColor: "#dcece7",
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    color: "#1e293b",
    fontSize: 19,
    fontWeight: "700",
    marginBottom: 4,
  },
  headerSubtitle: {
    color: "#526579",
    lineHeight: 18,
  },
  doctorDescription: {
    color: "#526579",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
  },
  privacyNotice: {
    fontSize: 12,
    lineHeight: 17,
    marginHorizontal: 20,
    marginBottom: 8,
    color: "#526579",
    textAlign: "center",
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
    backgroundColor: "#e5f4ef",
    justifyContent: "center",
    alignItems: "center",
  },
  actionButtonText: {
    fontSize: 14,
    color: "#147e6b",
  },
  noMessagesText: {
    textAlign: "center",
    color: "#64748b",
    marginVertical: 24,
    fontSize: 16,
  },
  bubbleDoctor: {
    backgroundColor: "#f1f5f9",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 20,
    padding: 16,
    maxWidth: "84%",
    borderColor: "#e2e8f0",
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
    backgroundColor: "#147e6b",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 4,
    padding: 16,
    maxWidth: "84%",
    shadowColor: "#147e6b",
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
    color: "rgba(255,255,255,0.82)",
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
    borderColor: "#dbe4eb",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#ffffff",
    color: "#111827",
    fontSize: 15,
  },
  inputDark: {
    backgroundColor: "#1f2937",
    borderColor: "#374151",
    color: "#f3f4f6",
  },
  sendButton: {
    backgroundColor: "#147e6b",
    borderRadius: 25,
    width: 50,
    height: 50,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#147e6b",
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  legacyMessageNotice: {
    marginTop: 5,
    color: "#8a5a00",
    fontSize: 10,
    fontWeight: "600",
  },
  keyModalOverlay: {
    flex: 1,
    justifyContent: "center",
    padding: 22,
    backgroundColor: "rgba(15, 23, 42, 0.58)",
  },
  keyModalCard: {
    alignItems: "center",
    padding: 24,
    borderRadius: 20,
    backgroundColor: "#ffffff",
    gap: 12,
  },
  keyModalTitle: {
    color: "#1e293b",
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  keyModalDescription: {
    color: "#526579",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  recoveryKeyText: {
    width: "100%",
    padding: 14,
    borderRadius: 10,
    backgroundColor: "#f1f5f9",
    color: "#1e293b",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 13,
    lineHeight: 20,
  },
  recoveryKeyInput: {
    width: "100%",
    minHeight: 82,
    padding: 12,
    borderWidth: 1,
    borderColor: "#dbe4eb",
    borderRadius: 10,
    color: "#1e293b",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 13,
  },
  recoveryAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 8,
  },
  recoveryActionText: {
    color: "#0f6657",
    fontWeight: "600",
  },
  keyPrimaryButton: {
    minHeight: 46,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: "#147e6b",
  },
  keyPrimaryButtonText: {
    color: "#ffffff",
    fontWeight: "700",
  },
  disabledButton: {
    opacity: 0.55,
  },
  encryptionError: {
    color: "#b42318",
    fontSize: 13,
    textAlign: "center",
  },
});
