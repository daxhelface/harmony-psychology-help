import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Picker } from "@react-native-picker/picker";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { File as ExpoFile, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { ChatAudioPlayer } from "@/components/chat-audio-player";
import { useAuth } from "@/contexts/AuthContext";
import { useAppTheme } from "@/contexts/ThemeContext";
import { getSupabaseClient } from "@/supabaseClient";
import { getCountryName } from "@/constants/countries";
import {
  type ChatMediaType,
  createChatAttachmentUrl,
  removeChatAttachment,
  uploadChatAttachment,
} from "@/utils/chat-attachments";

const MAX_VOICE_NOTE_MILLISECONDS = 5 * 60 * 1000;
const CHAT_ATTACHMENT_BUCKET = "chat-attachments";

type Message = {
  id: string;
  senderId: string;
  sender?: string;
  text: string;
  time: string;
  read: boolean;
  readAt?: string;
  isDelivered?: boolean;
  messageType: "text" | ChatMediaType;
  attachmentPath?: string | null;
  attachmentUrl?: string;
  viewOnce?: boolean;
  viewedAt?: string | null;
  deleted?: boolean;
};

type ViewOnceContent = {
  id: string;
  type: "text" | ChatMediaType;
  text?: string;
  uri?: string;
  objectUrl?: boolean;
};

async function downloadViewOnceMedia(
  blob: Blob,
  messageId: string,
  attachmentPath: string,
): Promise<{ uri: string; objectUrl: boolean }> {
  if (Platform.OS === "web") {
    return { uri: URL.createObjectURL(blob), objectUrl: true };
  }

  const extension =
    attachmentPath.split(".").pop()?.replace(/[^a-z0-9]/gi, "") || "media";
  const file = new ExpoFile(Paths.cache, `view-once-${messageId}.${extension}`);
  file.write(new Uint8Array(await blob.arrayBuffer()));
  return { uri: file.uri, objectUrl: false };
}

function releaseViewOnceMedia(content: ViewOnceContent): void {
  if (!content.uri) return;
  if (content.objectUrl) {
    URL.revokeObjectURL(content.uri);
    return;
  }

  const file = new ExpoFile(content.uri);
  if (file.exists) file.delete();
}

type Doctor = {
  id: string;
  name: string;
  email: string;
  specialty?: string;
  countryCode: string;
};

function isMessageType(value: unknown): value is Message["messageType"] {
  return value === "text" || value === "image" || value === "audio";
}

export default function ChatScreen() {
  const { user, profile } = useAuth();
  const { darkMode } = useAppTheme();
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState("");
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [viewOnce, setViewOnce] = useState(false);
  const [openingViewOnceId, setOpeningViewOnceId] = useState<string | null>(null);
  const [viewOnceContent, setViewOnceContent] =
    useState<ViewOnceContent | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const viewOnceContentRef = useRef<ViewOnceContent | null>(null);
  const stoppingRecordingRef = useRef(false);
  const recordingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopVoiceRecordingRef = useRef<() => void>(() => {});
  const audioRecorder = useAudioRecorder(RecordingPresets.LOW_QUALITY);
  const recorderStatus = useAudioRecorderState(audioRecorder, 250);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedCountryCode, setSelectedCountryCode] = useState(
    profile?.countryCode ?? "",
  );
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [chatError, setChatError] = useState("");
  const countriesWithDoctors = Array.from(
    new Set(doctors.map((doctor) => doctor.countryCode)),
  )
    .map((code) => ({ code, name: getCountryName(code) || code }))
    .sort((left, right) => left.name.localeCompare(right.name));
  const doctorsInSelectedCountry = doctors.filter(
    (doctor) => doctor.countryCode === selectedCountryCode,
  );
  const selectedDoctor =
    doctorsInSelectedCountry.find((doctor) => doctor.id === selectedDoctorId) ??
    null;

  const reportChatError = useCallback((title: string, error: unknown) => {
    let details = "Please try again later.";
    if (error instanceof Error) {
      details = error.message;
    } else if (
      error &&
      typeof error === "object" &&
      "message" in error &&
      typeof error.message === "string"
    ) {
      details = error.message;
      if ("code" in error && typeof error.code === "string") {
        details += ` (code ${error.code})`;
      }
    }
    setChatError(`${title}: ${details}`);
    if (Platform.OS !== "web") {
      Alert.alert(title, details);
    }
  }, []);

  const closeViewOnce = useCallback(() => {
    const current = viewOnceContentRef.current;
    viewOnceContentRef.current = null;
    setViewOnceContent(null);
    if (!current) return;
    try {
      releaseViewOnceMedia(current);
    } catch (error) {
      reportChatError("Temporary media cleanup failed", error);
    }
  }, [reportChatError]);

  useEffect(
    () => () => {
      const current = viewOnceContentRef.current;
      if (current) {
        try {
          releaseViewOnceMedia(current);
        } catch (error) {
          console.error("Temporary view-once media cleanup failed:", error);
        }
      }
    },
    [],
  );

  const sendAttachment = useCallback(
    async (
      uri: string,
      mediaType: ChatMediaType,
      mimeType?: string | null,
    ) => {
      const targetDoctor = selectedDoctor;
      if (!user || !targetDoctor) {
        reportChatError(
          "Select a doctor",
          new Error("Choose a doctor before sending an attachment."),
        );
        return;
      }

      const useViewOnce = viewOnce;
      const conversationId = `${user.id}_${targetDoctor.id}`;
      setSendingMessage(true);
      setChatError("");
      let attachmentPath: string | null = null;
      let messagePersisted = false;
      try {
        attachmentPath = await uploadChatAttachment(
          user.id,
          uri,
          mediaType,
          mimeType,
        );
        const supabase = getSupabaseClient();
        let messageId: string;

        if (useViewOnce) {
          const { data, error } = await supabase.rpc(
            "send_view_once_message",
            {
              p_conversation_id: conversationId,
              p_receiver_id: targetDoctor.id,
              p_message_type: mediaType,
              p_text: null,
              p_attachment_path: attachmentPath,
            },
          );
          if (error) throw error;
          if (typeof data !== "string") {
            throw new Error("Supabase did not return the sent message ID.");
          }
          messageId = data;
        } else {
          const { error: conversationError } = await supabase
            .from("conversations")
            .update({ updated_at: new Date().toISOString() })
            .eq("id", conversationId);
          if (conversationError) throw conversationError;

          const { data, error } = await supabase
            .from("messages")
            .insert({
              conversation_id: conversationId,
              sender: "user",
              sender_id: user.id,
              receiver_id: targetDoctor.id,
              text: mediaType === "image" ? "Photo" : "Voice note",
              message_type: mediaType,
              attachment_path: attachmentPath,
              view_once: false,
            })
            .select("id")
            .single();
          if (error) throw error;
          messageId = data.id;
        }
        messagePersisted = true;

        let attachmentUrl: string | undefined;
        if (!useViewOnce) {
          try {
            attachmentUrl = await createChatAttachmentUrl(attachmentPath);
          } catch (error) {
            reportChatError("Attachment preview failed", error);
          }
        }

        const now = new Date();
        setMessages((current) =>
          current.some((message) => message.id === messageId)
            ? current
            : [
                ...current,
                {
            id: messageId,
            senderId: user.id,
            text: useViewOnce
              ? `View once ${mediaType}`
              : mediaType === "image"
                ? "Photo"
                : "Voice note",
            time: now.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            read: false,
            isDelivered: true,
            messageType: mediaType,
            attachmentPath,
            attachmentUrl,
            viewOnce: useViewOnce,
            viewedAt: null,
            deleted: false,
                },
              ],
        );
        setViewOnce(false);
        setMessageText("");
      } catch (error) {
        if (attachmentPath && !messagePersisted) {
          try {
            await removeChatAttachment(attachmentPath);
          } catch (cleanupError) {
            reportChatError("Attachment cleanup failed", cleanupError);
          }
        }
        reportChatError("Media message failed", error);
      } finally {
        setSendingMessage(false);
      }
    },
    [reportChatError, selectedDoctor, user, viewOnce],
  );

  const pickImage = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        throw new Error("Photo library permission was denied.");
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      await sendAttachment(asset.uri, "image", asset.mimeType);
    } catch (error) {
      reportChatError("Image could not be selected", error);
    }
  };

  const stopVoiceRecording = useCallback(async () => {
    if (!recorderStatus.isRecording || stoppingRecordingRef.current) return;
    stoppingRecordingRef.current = true;
    if (recordingTimeoutRef.current) {
      clearTimeout(recordingTimeoutRef.current);
      recordingTimeoutRef.current = null;
    }
    let recordingUri: string | null = null;
    try {
      await audioRecorder.stop();
      recordingUri = audioRecorder.uri;
      if (!recordingUri) throw new Error("The voice recording is empty.");
      await sendAttachment(recordingUri, "audio");
    } catch (error) {
      reportChatError("Voice recording failed", error);
    } finally {
      if (recordingUri) {
        try {
          if (recordingUri.startsWith("blob:")) {
            URL.revokeObjectURL(recordingUri);
          } else if (Platform.OS !== "web") {
            const file = new ExpoFile(recordingUri);
            if (file.exists) file.delete();
          }
        } catch (cleanupError) {
          reportChatError("Voice recording cleanup failed", cleanupError);
        }
      }
      try {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
      } catch (error) {
        reportChatError("Audio mode could not be restored", error);
      }
      stoppingRecordingRef.current = false;
    }
  }, [audioRecorder, recorderStatus.isRecording, reportChatError, sendAttachment]);

  useEffect(() => {
    stopVoiceRecordingRef.current = () => {
      void stopVoiceRecording();
    };
  }, [stopVoiceRecording]);

  const startVoiceRecording = async () => {
    if (!user || !selectedDoctor) {
      reportChatError(
        "Select a doctor",
        new Error("Choose a doctor before recording a voice note."),
      );
      return;
    }

    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        throw new Error("Microphone permission was denied.");
      }
      stoppingRecordingRef.current = false;
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      recordingTimeoutRef.current = setTimeout(
        () => stopVoiceRecordingRef.current(),
        MAX_VOICE_NOTE_MILLISECONDS,
      );
    } catch (error) {
      try {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
      } catch (resetError) {
        reportChatError("Audio mode could not be restored", resetError);
      }
      reportChatError("Voice recording could not start", error);
    }
  };

  const openViewOnceMessage = useCallback(
    async (message: Message) => {
      if (!user || !message.viewOnce || message.senderId === user.id) return;
      setOpeningViewOnceId(message.id);
      setChatError("");
      let downloadedMedia: ViewOnceContent | null = null;
      try {
        if (message.messageType !== "text") {
          if (!message.attachmentPath) {
            throw new Error("The view-once attachment path is missing.");
          }
          const { data: blob, error: downloadError } = await getSupabaseClient()
            .storage.from(CHAT_ATTACHMENT_BUCKET)
            .download(message.attachmentPath);
          if (downloadError) throw downloadError;
          if (!blob) throw new Error("The view-once attachment is unavailable.");
          const localMedia = await downloadViewOnceMedia(
            blob,
            message.id,
            message.attachmentPath,
          );
          downloadedMedia = {
            id: message.id,
            type: message.messageType,
            uri: localMedia.uri,
            objectUrl: localMedia.objectUrl,
          };
        }

        const { data, error } = await getSupabaseClient().rpc(
          "consume_view_once_message",
          { p_message_id: message.id },
        );
        if (error) throw error;
        const consumed = Array.isArray(data) ? data[0] : data;
        if (!consumed || !isMessageType(consumed.message_type)) {
          throw new Error("Supabase returned an invalid view-once message.");
        }
        if (
          consumed.message_type === "text" &&
          typeof consumed.content !== "string"
        ) {
          throw new Error("The view-once message content is unavailable.");
        }

        if (consumed.attachment_path) {
          try {
            await removeChatAttachment(consumed.attachment_path);
          } catch (cleanupError) {
            reportChatError("View-once attachment cleanup failed", cleanupError);
          }
        }

        setMessages((current) =>
          current.map((item) =>
            item.id === message.id
              ? {
                  ...item,
                  text: "[Viewed once]",
                  viewedAt: new Date().toISOString(),
                  deleted: true,
                  attachmentUrl: undefined,
                }
              : item,
          ),
        );
        const openedContent: ViewOnceContent = {
          id: message.id,
          type: consumed.message_type,
          text: consumed.message_type === "text" ? consumed.content : undefined,
          uri: downloadedMedia?.uri,
          objectUrl: downloadedMedia?.objectUrl,
        };
        viewOnceContentRef.current = openedContent;
        setViewOnceContent(openedContent);
        downloadedMedia = null;
      } catch (error) {
        if (downloadedMedia) {
          try {
            releaseViewOnceMedia(downloadedMedia);
          } catch (cleanupError) {
            reportChatError("Temporary media cleanup failed", cleanupError);
          }
        }
        reportChatError("View-once message could not be opened", error);
      } finally {
        setOpeningViewOnceId(null);
      }
    },
    [reportChatError, user],
  );

  useEffect(() => {
    if (!user) {
      return;
    }

    const supabase = getSupabaseClient();
    let active = true;
    const loadDoctors = async () => {
      setLoadingMessages(true);
      const { data, error } = await supabase
        .from("doctors")
        .select("id, email, display_name, specialty, country_code")
        .eq("active", true)
        .not("country_code", "is", null)
        .neq("country_code", "")
        .order("country_code", { ascending: true })
        .order("display_name", { ascending: true });
      if (error) throw error;
      if (!active) return;
      const activeDoctors: Doctor[] = (data ?? []).flatMap((doctor) => {
        const countryCode = doctor.country_code?.trim().toUpperCase();
        if (!countryCode || !getCountryName(countryCode)) return [];
        return [
          {
            id: doctor.id,
            name: doctor.display_name || "Doctor",
            email: doctor.email || "",
            specialty: doctor.specialty || "",
            countryCode,
          },
        ];
      });
      const nextCountryCode = activeDoctors.some(
        (doctor) => doctor.countryCode === selectedCountryCode,
      )
        ? selectedCountryCode
        : activeDoctors.some(
              (doctor) => doctor.countryCode === profile?.countryCode,
            )
          ? profile?.countryCode ?? ""
          : activeDoctors[0]?.countryCode ?? "";
      setDoctors(activeDoctors);
      setSelectedCountryCode(nextCountryCode);
      setSelectedDoctorId((current) =>
        activeDoctors.some(
          (doctor) =>
            doctor.id === current && doctor.countryCode === nextCountryCode,
        )
          ? current
          : activeDoctors.find(
              (doctor) => doctor.countryCode === nextCountryCode,
            )?.id ?? "",
      );
      setChatError("");
      if (activeDoctors.length === 0) {
        setMessages([]);
        setLoadingMessages(false);
      }
    };
    void loadDoctors().catch((error: unknown) => {
      console.error("Failed to load available doctors:", error);
      if (!active) return;
      setDoctors([]);
      setSelectedCountryCode("");
      setSelectedDoctorId("");
      setMessages([]);
      setLoadingMessages(false);
      reportChatError("Unable to load doctors", error);
    });
    const channel = supabase
      .channel(`active-doctors-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "doctors" },
        () => {
          void loadDoctors().catch((error: unknown) =>
            reportChatError("Unable to refresh available doctors", error),
          );
        },
      )
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [user, profile?.countryCode, reportChatError, selectedCountryCode]);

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
          .select(
            "id, sender_id, sender, text, read, read_at, created_at, message_type, attachment_path, view_once, viewed_at, deleted",
          )
          .eq("conversation_id", userConversationId)
          .order("created_at", { ascending: true });
        if (error) throw error;
        if (!active) return;

        const newMessages: Message[] = await Promise.all(
          (data ?? []).map(async (message) => {
            if (!isMessageType(message.message_type)) {
              throw new Error("A chat message has an unsupported type.");
            }
            let attachmentUrl: string | undefined;
            if (
              message.attachment_path &&
              !message.view_once &&
              !message.deleted
            ) {
              try {
                attachmentUrl = await createChatAttachmentUrl(
                  message.attachment_path,
                );
              } catch (attachmentError) {
                reportChatError("Attachment could not be loaded", attachmentError);
              }
            }
            return {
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
              messageType: message.message_type,
              attachmentPath: message.attachment_path,
              attachmentUrl,
              viewOnce: message.view_once,
              viewedAt: message.viewed_at,
              deleted: message.deleted,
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
        reportChatError("Unable to load chat", error);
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
  }, [user, selectedDoctor, reportChatError]);

  const handleSend = async () => {
    if (!messageText.trim() || sendingMessage) return;
    if (!user || !selectedDoctor) {
      Alert.alert("Select a doctor", "Choose a doctor before sending a message.");
      return;
    }

    setChatError("");
    const doctorId = selectedDoctor.id;
    const conversationId = `${user.id}_${doctorId}`;
    const text = messageText.trim();
    const useViewOnce = viewOnce && !editingId;
    let optimisticId: string | null = null;

    setSendingMessage(true);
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
            text: useViewOnce ? "View once message" : text,
            time: now.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            read: false,
            isDelivered: false,
            messageType: "text",
            viewOnce: useViewOnce,
            viewedAt: null,
            deleted: false,
          },
        ]);

        let sentMessageId: string;
        if (useViewOnce) {
          const { data, error } = await supabase.rpc(
            "send_view_once_message",
            {
              p_conversation_id: conversationId,
              p_receiver_id: doctorId,
              p_message_type: "text",
              p_text: text,
              p_attachment_path: null,
            },
          );
          if (error) throw error;
          if (typeof data !== "string") {
            throw new Error("Supabase did not return the sent message ID.");
          }
          sentMessageId = data;
        } else {
          const { error: conversationError } = await supabase
            .from("conversations")
            .update({ updated_at: now.toISOString() })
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
              message_type: "text",
              attachment_path: null,
              view_once: false,
            })
            .select("id")
            .single();
          if (error) throw error;
          sentMessageId = sentMessage.id;
        }

        setMessages((prev) =>
          prev.map((message) =>
            message.id === optimisticId
              ? { ...message, id: sentMessageId, isDelivered: true }
              : message,
          ),
        );
      }
      setMessageText("");
      setViewOnce(false);
    } catch (error) {
      console.error("Error sending message:", error);
      reportChatError("Message failed", error);
      if (optimisticId) {
        setMessages((prev) =>
          prev.filter((message) => message.id !== optimisticId),
        );
      }
    } finally {
      setSendingMessage(false);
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
            const message = messages.find((item) => item.id === messageId);
            const { error } = await getSupabaseClient()
              .from("messages")
              .update({ text: "[Message deleted]", deleted: true })
              .eq("id", messageId)
              .eq("sender_id", user.id);
            if (error) throw error;
            if (message?.attachmentPath) {
              try {
                await removeChatAttachment(message.attachmentPath);
              } catch (cleanupError) {
                reportChatError("Message deleted but media cleanup failed", cleanupError);
              }
            }
          } catch (error) {
            reportChatError("Message could not be deleted", error);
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

  const recordingSeconds = Math.floor(recorderStatus.durationMillis / 1000);

  return (
    <ThemedView style={[styles.container, darkMode && styles.containerDark]}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.doctorSelector}>
          <ThemedText style={styles.doctorSelectorTitle}>
            Choose a country and support doctor
          </ThemedText>
          {doctors.length === 0 ? (
            <ThemedText style={styles.noDoctorsText}>
              No active support doctors are available in any country yet.
            </ThemedText>
          ) : (
            <>
              <ThemedText style={styles.countryLabel}>
                Available countries
              </ThemedText>
              <View
                style={[
                  styles.countryPicker,
                  darkMode && styles.countryPickerDark,
                ]}
              >
                <Picker
                  enabled={!recorderStatus.isRecording && !sendingMessage}
                  selectedValue={selectedCountryCode}
                  onValueChange={(value) => {
                    const countryCode = String(value);
                    const countryDoctors = doctors.filter(
                      (doctor) => doctor.countryCode === countryCode,
                    );
                    setSelectedCountryCode(countryCode);
                    setSelectedDoctorId(countryDoctors[0]?.id ?? "");
                    setMessages([]);
                    setMessageText("");
                    setEditingId(null);
                    setViewOnce(false);
                    setChatError("");
                    setLoadingMessages(countryDoctors.length > 0);
                  }}
                  style={{ color: darkMode ? "#f3f4f6" : "#111827" }}
                  dropdownIconColor={darkMode ? "#f3f4f6" : "#111827"}
                >
                  {countriesWithDoctors.map((country) => (
                    <Picker.Item
                      key={country.code}
                      label={country.name}
                      value={country.code}
                    />
                  ))}
                </Picker>
              </View>
              <ThemedText style={styles.countryLabel}>
                Available doctors
              </ThemedText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.doctorList}
              >
                {doctorsInSelectedCountry.map((doctor) => {
                  const isSelected = doctor.id === selectedDoctor?.id;
                  return (
                    <TouchableOpacity
                      key={doctor.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      disabled={recorderStatus.isRecording || sendingMessage}
                      onPress={() => {
                        setMessages([]);
                        setMessageText("");
                        setEditingId(null);
                        setViewOnce(false);
                        setChatError("");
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
            </>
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
                  {!isDoctorMessage && !message.viewOnce && !message.deleted && (
                    <View style={styles.messageActionsContainer}>
                      {message.messageType === "text" && (
                        <TouchableOpacity
                          onPress={() => handleEditMessage(message)}
                          style={styles.actionButton}
                        >
                          <MaterialIcons
                            name="edit"
                            size={16}
                            color="#ff4e8a"
                          />
                        </TouchableOpacity>
                      )}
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
                    {message.viewOnce ? (
                      message.viewedAt || message.deleted ? (
                        <ThemedText
                          style={
                            isDoctorMessage
                              ? [styles.messageText, darkMode && styles.messageTextDark]
                              : styles.messageTextUser
                          }
                        >
                          Opened once
                        </ThemedText>
                      ) : isUserMessage ? (
                        <ThemedText style={styles.messageTextUser}>
                          {message.messageType === "image"
                            ? "View-once photo sent"
                            : message.messageType === "audio"
                              ? "View-once voice note sent"
                              : "View-once message sent"}
                        </ThemedText>
                      ) : (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Open view-once message"
                          disabled={openingViewOnceId === message.id}
                          onPress={() => void openViewOnceMessage(message)}
                          style={styles.viewOnceButton}
                        >
                          {openingViewOnceId === message.id ? (
                            <ActivityIndicator color="#fff" />
                          ) : (
                            <MaterialIcons
                              name="visibility"
                              size={20}
                              color="#fff"
                            />
                          )}
                          <ThemedText style={styles.viewOnceButtonText}>
                            Open once
                          </ThemedText>
                        </TouchableOpacity>
                      )
                    ) : message.deleted ? (
                      <ThemedText
                        style={
                          isDoctorMessage
                            ? [styles.messageText, darkMode && styles.messageTextDark]
                            : styles.messageTextUser
                        }
                      >
                        Message deleted
                      </ThemedText>
                    ) : message.messageType === "image" ? (
                      message.attachmentUrl ? (
                        <Image
                          source={{ uri: message.attachmentUrl }}
                          style={styles.messageImage}
                          resizeMode="contain"
                          accessibilityLabel="Chat image attachment"
                        />
                      ) : (
                        <ThemedText style={styles.messageText}>
                          Image unavailable
                        </ThemedText>
                      )
                    ) : message.messageType === "audio" ? (
                      message.attachmentUrl ? (
                        <ChatAudioPlayer
                          uri={message.attachmentUrl}
                          darkMode={isDoctorMessage && darkMode}
                        />
                      ) : (
                        <ThemedText style={styles.messageText}>
                          Voice note unavailable
                        </ThemedText>
                      )
                    ) : (
                      <ThemedText
                        style={
                          isDoctorMessage
                            ? [styles.messageText, darkMode && styles.messageTextDark]
                            : styles.messageTextUser
                        }
                      >
                        {message.text}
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

        <Modal
          visible={!!viewOnceContent}
          transparent
          animationType="fade"
          onRequestClose={closeViewOnce}
        >
          <View style={styles.viewOnceModal}>
            <View
              style={[
                styles.viewOnceCard,
                darkMode && styles.viewOnceCardDark,
              ]}
            >
              <View style={styles.viewOnceHeader}>
                <ThemedText type="title">View once</ThemedText>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Close view-once message"
                  onPress={closeViewOnce}
                  style={styles.actionButton}
                >
                  <MaterialIcons
                    name="close"
                    size={24}
                    color={darkMode ? "#f3f4f6" : "#374151"}
                  />
                </TouchableOpacity>
              </View>
              {viewOnceContent?.type === "text" ? (
                <ScrollView style={styles.viewOnceTextContainer}>
                  <ThemedText style={darkMode && styles.messageTextDark}>
                    {viewOnceContent.text}
                  </ThemedText>
                </ScrollView>
              ) : viewOnceContent?.type === "image" && viewOnceContent.uri ? (
                <Image
                  source={{ uri: viewOnceContent.uri }}
                  style={styles.viewOnceImage}
                  resizeMode="contain"
                  accessibilityLabel="View-once image"
                />
              ) : viewOnceContent?.type === "audio" && viewOnceContent.uri ? (
                <ChatAudioPlayer
                  uri={viewOnceContent.uri}
                  darkMode={darkMode}
                />
              ) : null}
              <ThemedText
                style={[styles.viewOnceHint, darkMode && styles.messageTextDark]}
              >
                This message is removed for both people after opening. Screenshots
                and screen recordings may still be possible.
              </ThemedText>
            </View>
          </View>
        </Modal>

        {chatError ? (
          <ThemedText
            style={[styles.chatError, darkMode && styles.chatErrorDark]}
          >
            {chatError}
          </ThemedText>
        ) : null}

        {recorderStatus.isRecording && (
          <ThemedText style={styles.recordingStatus}>
            Recording {Math.floor(recordingSeconds / 60)}:
            {String(recordingSeconds % 60).padStart(2, "0")} / 5:00
          </ThemedText>
        )}
        {!editingId && (
          <View style={styles.composerOptions}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Attach an image"
              onPress={() => void pickImage()}
              disabled={!selectedDoctor || sendingMessage || recorderStatus.isRecording}
              style={styles.composerIconButton}
            >
              <MaterialIcons name="image" size={23} color="#ff4e8a" />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={
                recorderStatus.isRecording
                  ? "Stop and send voice note"
                  : "Record voice note"
              }
              onPress={() =>
                recorderStatus.isRecording
                  ? void stopVoiceRecording()
                  : void startVoiceRecording()
              }
              disabled={!selectedDoctor || sendingMessage}
              style={styles.composerIconButton}
            >
              <MaterialIcons
                name={recorderStatus.isRecording ? "stop" : "mic"}
                size={23}
                color={recorderStatus.isRecording ? "#d92d20" : "#ff4e8a"}
              />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Toggle view once"
              accessibilityState={{ selected: viewOnce }}
              onPress={() => setViewOnce((current) => !current)}
              disabled={!selectedDoctor || sendingMessage}
              style={[
                styles.viewOnceToggle,
                viewOnce && styles.viewOnceToggleSelected,
              ]}
            >
              <MaterialIcons
                name="visibility"
                size={18}
                color={viewOnce ? "#fff" : "#ff4e8a"}
              />
              <ThemedText
                style={[
                  styles.viewOnceToggleText,
                  viewOnce && styles.viewOnceToggleTextSelected,
                ]}
              >
                View once
              </ThemedText>
            </TouchableOpacity>
          </View>
        )}
        <View style={[styles.inputBar, darkMode && styles.inputBarDark]}>
          <TextInput
            style={[styles.input, darkMode && styles.inputDark]}
            placeholder={
              selectedDoctor
                ? "Type your message..."
                : countriesWithDoctors.length
                  ? "Choose a country and doctor first"
                  : "No active doctors are available yet"
            }
            placeholderTextColor="#999"
            value={messageText}
            onChangeText={setMessageText}
            maxLength={5000}
            multiline
            editable={!!selectedDoctor && !sendingMessage}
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
            accessibilityRole="button"
            accessibilityLabel={editingId ? "Save edited message" : "Send message"}
            style={[
              styles.sendButton,
              (!messageText.trim() || sendingMessage) && { opacity: 0.6 },
            ]}
            onPress={handleSend}
            disabled={!messageText.trim() || !selectedDoctor || sendingMessage}
          >
            {sendingMessage ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <MaterialIcons
                name={editingId ? "check" : "send"}
                size={24}
                color="#fff"
              />
            )}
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
  countryLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 4,
  },
  countryPicker: {
    borderWidth: 1,
    borderColor: "#dbe3eb",
    borderRadius: 12,
    marginBottom: 8,
    overflow: "hidden",
  },
  countryPickerDark: {
    borderColor: "#374151",
    backgroundColor: "#1f2937",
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
  chatError: {
    color: "#b91c1c",
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  chatErrorDark: {
    color: "#fca5a5",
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
  messageImage: {
    width: 220,
    height: 180,
    borderRadius: 12,
    backgroundColor: "#e5e7eb",
  },
  viewOnceButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#ff4e8a",
  },
  viewOnceButtonText: {
    color: "#fff",
    fontWeight: "700",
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
  composerOptions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  composerIconButton: {
    minWidth: 42,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 21,
    backgroundColor: "#fff4f8",
  },
  viewOnceToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#ff4e8a",
  },
  viewOnceToggleSelected: {
    backgroundColor: "#ff4e8a",
  },
  viewOnceToggleText: {
    color: "#ff4e8a",
    fontSize: 13,
    fontWeight: "700",
  },
  viewOnceToggleTextSelected: {
    color: "#fff",
  },
  recordingStatus: {
    color: "#d92d20",
    fontWeight: "700",
    textAlign: "center",
    paddingTop: 6,
  },
  viewOnceModal: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  viewOnceCard: {
    width: "100%",
    maxWidth: 520,
    padding: 20,
    borderRadius: 20,
    backgroundColor: "#fff",
  },
  viewOnceCardDark: {
    backgroundColor: "#111827",
  },
  viewOnceHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  viewOnceTextContainer: {
    maxHeight: 320,
  },
  viewOnceImage: {
    width: "100%",
    height: 360,
    borderRadius: 12,
    backgroundColor: "#e5e7eb",
  },
  viewOnceHint: {
    marginTop: 18,
    fontSize: 12,
    opacity: 0.75,
    lineHeight: 18,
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
