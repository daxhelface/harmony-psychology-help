// The standalone portal loads the Supabase client from its ESM CDN endpoint.
// eslint-disable-next-line import/no-unresolved
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import {
  chatKeyPairFromPrivateKey,
  decryptChatMessage,
  decryptPrivateKeyWithPassword,
  encryptChatMessage,
  encryptPrivateKeyForPassword,
  generateChatKeyPair,
  getWebRandomBytes,
  isEncryptedChatMessage,
} from "./utils/chat-crypto.mjs";

const DOCTOR_INVITE_BATCH_SIZE = 30;
const supabaseUrl = document.querySelector('meta[name="supabase-url"]')?.content;
const supabaseAnonKey = document.querySelector('meta[name="supabase-anon-key"]')?.content;
const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

const authGate = document.getElementById("authGate");
const doctorApp = document.getElementById("doctorApp");
const authSubtitle = document.getElementById("authSubtitle");
const authHint = document.getElementById("authHint");
const authError = document.getElementById("authError");
const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");
const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const signupName = document.getElementById("signupName");
const signupCountry = document.getElementById("signupCountry");
const signupSpecialty = document.getElementById("signupSpecialty");
const signupDescription = document.getElementById("signupDescription");
const signupEmail = document.getElementById("signupEmail");
const signupPassword = document.getElementById("signupPassword");
const loginButton = document.getElementById("loginButton");
const signupButton = document.getElementById("signupButton");
const resendVerificationButton = document.getElementById("resendVerificationButton");
const showSignupButton = document.getElementById("showSignupButton");
const showLoginButton = document.getElementById("showLoginButton");
const applicationStatusPanel = document.getElementById("applicationStatusPanel");
const applicationStatusTitle = document.getElementById("applicationStatusTitle");
const applicationStatusMessage = document.getElementById("applicationStatusMessage");
const applicationSignOutButton = document.getElementById("applicationSignOutButton");
const manageApplicationsButton = document.getElementById("manageApplicationsButton");
const adminApplicationsDialog = document.getElementById("adminApplicationsDialog");
const closeAdminApplicationsButton = document.getElementById("closeAdminApplicationsButton");
const refreshApplicationsButton = document.getElementById("refreshApplicationsButton");
const doctorApplications = document.getElementById("doctorApplications");
const adminApplicationsError = document.getElementById("adminApplicationsError");
const createDoctorInviteButton = document.getElementById("createDoctorInviteButton");
const doctorInviteCode = document.getElementById("doctorInviteCode");
const doctorInviteMessage = document.getElementById("doctorInviteMessage");
const doctorInviteError = document.getElementById("doctorInviteError");
const copyDoctorInviteButton = document.getElementById("copyDoctorInviteButton");
const signOutButton = document.getElementById("signOutButton");
const conversationList = document.getElementById("conversationList");
const messagesContainer = document.getElementById("messages");
const patientTitle = document.getElementById("patientTitle");
const patientStatus = document.getElementById("patientStatus");
const conversationCount = document.getElementById("conversationCount");
const doctorWorkspaceName = document.getElementById("doctorWorkspaceName");
const doctorAvatar = document.getElementById("doctorAvatar");
const doctorCountryValue = document.getElementById("doctorCountryValue");
const doctorCountrySummary = document.getElementById("doctorCountrySummary");
const doctorSpecialtyValue = document.getElementById("doctorSpecialtyValue");
const doctorDescriptionValue = document.getElementById("doctorDescriptionValue");
const selectedPatientName = document.getElementById("selectedPatientName");
const selectedPatientCountry = document.getElementById("selectedPatientCountry");
const selectedPatientStatus = document.getElementById("selectedPatientStatus");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const searchInput = document.getElementById("searchInput");
const toast = document.getElementById("toast");
const toastText = document.getElementById("toastText");
const chatEncryptionDialog = document.getElementById("chatEncryptionDialog");
const chatEncryptionRecoveryPanel = document.getElementById("chatEncryptionRecoveryPanel");
const chatEncryptionRecoveryKey = document.getElementById("chatEncryptionRecoveryKey");
const copyChatEncryptionRecoveryButton = document.getElementById(
  "copyChatEncryptionRecoveryButton",
);
const confirmChatEncryptionRecoveryButton = document.getElementById(
  "confirmChatEncryptionRecoveryButton",
);
const chatEncryptionUnlockForm = document.getElementById("chatEncryptionUnlockForm");
const chatEncryptionPassword = document.getElementById("chatEncryptionPassword");
const chatEncryptionRecoveryInput = document.getElementById("chatEncryptionRecoveryInput");
const chatEncryptionError = document.getElementById("chatEncryptionError");
const chatEncryptionUnlockMessage = document.getElementById(
  "chatEncryptionUnlockMessage",
);
const doctorProfileDialog = document.getElementById("doctorProfileDialog");
const doctorProfileForm = document.getElementById("doctorProfileForm");
const doctorPhotoFile = document.getElementById("doctorPhotoFile");
const doctorPhotoPreview = document.getElementById("doctorPhotoPreview");
const doctorProfileError = document.getElementById("doctorProfileError");
const editDoctorProfileButton = document.getElementById("editDoctorProfileButton");
const saveDoctorProfileButton = document.getElementById("saveDoctorProfileButton");
const closeDoctorProfileButton = document.getElementById("closeDoctorProfileButton");
const countryNames = new Map(
  Array.from(signupCountry.options).map((option) => [option.value, option.textContent]),
);

authHint.textContent =
  "Create a doctor account with your country, specialty, and description. Verify your email, then sign in and set up secure chat to connect with patients.";

if (!supabase) {
  authError.textContent =
    "Supabase is not configured for this portal. Build it with EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.";
}

let conversations = [];
let currentConversationId = null;
let currentConversationData = null;
let currentUser = null;
let doctorRecord = null;
let authOperation = false;
let messageSending = false;
let conversationChannel = null;
let messageChannel = null;
let doctorEncryptionKeyPair = null;
let currentPeerPublicKey = null;

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

const showToast = (text) => {
  toastText.textContent = text;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3500);
};

const formatTime = (timestamp) => {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const formatDateTime = (timestamp) => {
  if (!timestamp) return "—";
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
};

const doctorKeyStorageKey = (userId) => `sikio.chat.key.${userId}`;
const doctorRecoverySavedKey = (userId) => `sikio.chat.recovery.saved.${userId}`;

async function prepareDoctorEncryptionKey(userId, password, recoveryKey = "") {
  const { data: publicKeyRow, error: publicKeyError } = await supabase
    .from("chat_public_keys")
    .select("public_key")
    .eq("user_id", userId)
    .maybeSingle();
  if (publicKeyError) throw publicKeyError;

  const localKeyName = doctorKeyStorageKey(userId);
  let keyPair = null;
  let created = false;
  const storedEnvelope = localStorage.getItem(localKeyName);
  if (storedEnvelope && password) {
    try {
      keyPair = await decryptPrivateKeyWithPassword(
        JSON.parse(storedEnvelope),
        password,
      );
    } catch {
      if (!recoveryKey) {
        return {
          state: "unlock",
          message:
            "Enter the account password used on this browser, or enter your recovery key with the current account password.",
        };
      }
    }
  }

  if (!keyPair && recoveryKey) {
    keyPair = chatKeyPairFromPrivateKey(recoveryKey.trim());
  }

  if (!keyPair && publicKeyRow) {
    return {
      state: "unlock",
      message:
        "This account already has an encryption key. Enter the password for this browser or restore it with your recovery key.",
    };
  }

  if (!keyPair) {
    if (!password) {
      return {
        state: "unlock",
        message: "Enter your doctor account password to set up secure chat.",
      };
    }
    keyPair = await generateChatKeyPair(getWebRandomBytes);
    created = true;
  }

  if (publicKeyRow && keyPair.publicKey !== publicKeyRow.public_key) {
    throw new Error(
      "That recovery key does not match this account's encryption key.",
    );
  }

  const envelope = await encryptPrivateKeyForPassword(keyPair.privateKey, password);
  localStorage.setItem(localKeyName, JSON.stringify(envelope));

  if (!publicKeyRow) {
    const { error } = await supabase.from("chat_public_keys").upsert(
      { user_id: userId, public_key: keyPair.publicKey },
      { onConflict: "user_id" },
    );
    if (error) throw error;
  }

  doctorEncryptionKeyPair = keyPair;
  if (recoveryKey) {
    localStorage.setItem(doctorRecoverySavedKey(userId), "true");
  }
  const recoverySaved =
    localStorage.getItem(doctorRecoverySavedKey(userId)) === "true";
  return {
    state: created || !recoverySaved ? "recovery" : "ready",
    keyPair,
  };
}

function showDoctorRecoveryKey(keyPair) {
  doctorApp.hidden = true;
  authGate.hidden = true;
  chatEncryptionUnlockForm.hidden = true;
  chatEncryptionRecoveryPanel.hidden = false;
  chatEncryptionError.textContent = "";
  chatEncryptionRecoveryKey.value = keyPair.privateKey;
  chatEncryptionDialog.hidden = false;
}

function showDoctorEncryptionUnlock(message = "") {
  doctorApp.hidden = true;
  authGate.hidden = true;
  chatEncryptionRecoveryPanel.hidden = true;
  chatEncryptionUnlockForm.hidden = false;
  chatEncryptionUnlockMessage.textContent =
    message || "Unlock your end-to-end encryption key to read and send messages.";
  chatEncryptionError.textContent = "";
  chatEncryptionDialog.hidden = false;
}

function activateDoctorApp(user, doctor) {
  chatEncryptionDialog.hidden = true;
  authGate.hidden = true;
  applicationStatusPanel.hidden = true;
  resendVerificationButton.hidden = true;
  doctorApp.hidden = false;
  manageApplicationsButton.hidden = !doctor.is_admin;
  patientStatus.textContent = "End-to-end encrypted support";
  doctorWorkspaceName.textContent =
    doctor.display_name || user.user_metadata?.name || "Doctor workspace";
  doctorAvatar.textContent =
    doctorWorkspaceName.textContent.trim().charAt(0).toUpperCase() || "D";
  const countryName = countryNames.get(doctor.country_code) || "Country not set";
  doctorCountryValue.textContent = countryName;
  doctorCountrySummary.textContent = countryName;
  doctorSpecialtyValue.textContent = doctor.specialty || "Support Doctor";
  doctorDescriptionValue.textContent =
    doctor.description || "No practice description on file.";
  selectedPatientName.textContent = "No patient selected";
  selectedPatientCountry.textContent = "Choose a consultation to see its details.";
  selectedPatientStatus.textContent = "Waiting for selection";
  doctorRecord = doctor;
  currentUser = user;
  listenForConversations();
  if (!doctor.photo_url) {
    showToast("Add a professional profile photo so patients can recognize you.");
  }
}

async function loadDoctorApplications() {
  adminApplicationsError.textContent = "";
  doctorApplications.replaceChildren();
  const loading = document.createElement("p");
  loading.className = "application-description";
  loading.textContent = "Loading doctor applications...";
  doctorApplications.append(loading);

  const { data, error } = await supabase.rpc("admin_list_doctor_applications");
  if (error) throw error;

  doctorApplications.replaceChildren();
  if (!data?.length) {
    const empty = document.createElement("p");
    empty.className = "application-description";
    empty.textContent = "No doctor applications yet.";
    doctorApplications.append(empty);
    return;
  }

  for (const doctor of data) {
    const record = document.createElement("article");
    record.className = "application-record";
    record.setAttribute("role", "listitem");

    const heading = document.createElement("div");
    heading.className = "application-record-heading";
    const person = document.createElement("div");
    const name = document.createElement("div");
    name.className = "application-record-name";
    name.textContent = doctor.doctor_name || "Doctor";
    const email = document.createElement("div");
    email.className = "application-record-meta";
    email.textContent = doctor.doctor_email;
    person.append(name, email);

    const status = document.createElement("span");
    const validStatuses = ["pending", "approved", "rejected"];
    const statusValue = validStatuses.includes(doctor.application_status)
      ? doctor.application_status
      : "unknown";
    status.className = "application-status";
    status.dataset.status = statusValue;
    status.textContent = statusValue;
    heading.append(person, status);
    record.append(heading);

    const countryName =
      countryNames.get(doctor.doctor_country_code) ||
      doctor.doctor_country_code ||
      "";
    if (countryName) {
      const country = document.createElement("div");
      country.className = "application-record-meta";
      country.textContent = `Country: ${countryName}`;
      record.append(country);
    }

    const specialty = document.createElement("div");
    specialty.className = "application-record-meta";
    specialty.textContent = `Specialty: ${doctor.doctor_specialty || "Not provided"}`;
    record.append(specialty);

    const description = document.createElement("div");
    description.className = "application-record-meta";
    description.textContent = `Description: ${doctor.doctor_description || "Not provided"}`;
    record.append(description);

    const created = document.createElement("div");
    created.className = "application-record-meta";
    created.textContent = `Registered: ${formatDateTime(doctor.created_at)}`;
    record.append(created);

    if (statusValue === "pending") {
      const actions = document.createElement("div");
      actions.className = "application-actions";
      for (const [action, label] of [
        ["approve", "Approve doctor"],
        ["reject", "Reject application"],
      ]) {
        const button = document.createElement("button");
        button.type = "button";
        button.className =
          action === "approve" ? "primary-button" : "secondary-button";
        button.dataset.reviewAction = action;
        button.dataset.doctorId = doctor.doctor_id;
        button.textContent = label;
        actions.append(button);
      }
      record.append(actions);
    }
    doctorApplications.append(record);
  }
}

function stopListeners() {
  if (!supabase) return;
  if (conversationChannel) void supabase.removeChannel(conversationChannel);
  if (messageChannel) void supabase.removeChannel(messageChannel);
  conversationChannel = null;
  messageChannel = null;
}

function renderConversations() {
  const term = searchInput.value.trim().toLowerCase();
  conversationCount.textContent = `${conversations.length} ${
    conversations.length === 1 ? "conversation" : "conversations"
  }`;
  const visible = conversations.filter(({ data }) =>
    `${data.patientName || ""} ${data.lastMessage || ""}`
      .toLowerCase()
      .includes(term),
  );
  conversationList.replaceChildren();
  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "empty-text";
    empty.style.cssText = "padding:24px;color:#8696a0;text-align:center";
    empty.textContent = conversations.length
      ? "No patients match your search."
      : "Your patient conversations will appear here.";
    conversationList.append(empty);
    return;
  }

  for (const { id, data } of visible) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = `conversation${id === currentConversationId ? " active" : ""}`;
    item.dataset.conversationId = id;
    item.innerHTML = `
      <div class="avatar"><i class="fa-solid fa-user"></i></div>
      <div class="conversation-content">
        <div class="conversation-top">
          <div class="patient-name">${escapeHtml(data.patientName || "Patient")}${data.patientCountry ? ` · ${escapeHtml(data.patientCountry)}` : ""}</div>
          <div class="conversation-time">${escapeHtml(formatTime(data.updatedAt))}</div>
        </div>
        <div class="conversation-bottom">
          <div class="last-message">${escapeHtml(data.lastMessage || "Start a conversation")}</div>
        </div>
      </div>`;
    conversationList.append(item);
  }
}

async function renderMessages(items) {
  messagesContainer.replaceChildren();
  if (!items.length) {
    messagesContainer.innerHTML = `
      <div class="empty">
        <div>
          <i class="fa-regular fa-comments"></i>
          <div class="empty-title">Sikio-Chart Doctor Support</div>
          <div class="empty-text">Send a message to start the conversation.</div>
        </div>
      </div>`;
    return;
  }
  for (const message of items) {
    const isDoctor = message.sender_id === currentUser?.id;
    const bubble = document.createElement("div");
    bubble.className = `message ${isDoctor ? "doctor" : "patient"}`;
    const text = document.createElement("div");
    text.className = "message-text";
    if (message.deleted) {
      text.textContent = "Message deleted";
    } else if (isEncryptedChatMessage(message.text)) {
      try {
        text.textContent = decryptChatMessage(
          message.text,
          isDoctor ? doctorEncryptionKeyPair.publicKey : currentPeerPublicKey,
          currentPeerPublicKey,
          doctorEncryptionKeyPair.privateKey,
        );
      } catch (error) {
        console.error("Could not decrypt a chat message:", error);
        text.textContent = "Unable to decrypt this message. Check the recovery key.";
      }
    } else {
      text.textContent = message.text;
      bubble.classList.add("legacy-message");
      const notice = document.createElement("div");
      notice.className = "legacy-message-note";
      notice.textContent = "Older message — not end-to-end encrypted";
      bubble.append(notice);
    }
    const footer = document.createElement("div");
    footer.className = "message-footer";
    const time = document.createElement("span");
    time.className = "time";
    time.textContent = formatTime(message.created_at);
    footer.append(time);
    if (isDoctor) {
      const status = document.createElement("span");
      status.className = "checks";
      status.textContent = message.read ? "✓✓" : "✓";
      footer.append(status);
    }
    bubble.append(text, footer);
    messagesContainer.append(bubble);
  }
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

async function loadMessages(conversationId) {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  if (currentConversationId !== conversationId) return;
  await renderMessages(data ?? []);

  const unreadIds = (data ?? [])
    .filter((message) => message.receiver_id === currentUser.id && !message.read)
    .map((message) => message.id);
  if (unreadIds.length) {
    const { error: updateError } = await supabase
      .from("messages")
      .update({ read: true, read_at: new Date().toISOString() })
      .in("id", unreadIds);
    if (updateError) throw updateError;
  }
}

async function selectConversation(conversationId) {
  const selected = conversations.find((item) => item.id === conversationId);
  if (!selected) return;
  currentConversationId = selected.id;
  currentConversationData = selected.data;
  currentPeerPublicKey = null;
  renderConversations();
  messageInput.disabled = true;
  sendButton.disabled = true;
  patientStatus.textContent = "Loading secure conversation...";
  patientTitle.textContent = selected.data.patientName || "Patient";
  selectedPatientName.textContent = selected.data.patientName || "Patient";
  selectedPatientCountry.textContent =
    selected.data.patientCountry || "Country not provided";
  selectedPatientStatus.textContent = "Loading encrypted messages";
  stopMessageListener();

  const { data: patientKey, error: patientKeyError } = await supabase
    .from("chat_public_keys")
    .select("public_key")
    .eq("user_id", selected.data.userId)
    .maybeSingle();
  if (patientKeyError) throw patientKeyError;
  if (!patientKey) {
    throw new Error(
      "This patient has not set up secure chat yet. Ask them to open the chat in the app first.",
    );
  }
  if (currentConversationId !== selected.id) return;
  currentPeerPublicKey = patientKey.public_key;
  messageInput.disabled = false;
  sendButton.disabled = false;
  patientStatus.textContent = "End-to-end encrypted support conversation";
  selectedPatientStatus.textContent = "End-to-end encrypted";

  const { data: patient, error: patientError } = await supabase
    .from("profiles")
    .select("name")
    .eq("id", selected.data.userId)
    .maybeSingle();
  if (patientError) console.warn("Patient profile is not available:", patientError);
  if (currentConversationId === selected.id && patient?.name) {
    patientTitle.textContent = patient.name;
    selectedPatientName.textContent = patient.name;
  }

  await loadMessages(selected.id);
  messageChannel = supabase
    .channel(`doctor-messages-${selected.id}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${selected.id}`,
      },
      () => {
        void loadMessages(selected.id).catch((error) => {
          console.error("Message refresh failed:", error);
          showToast("Unable to refresh messages.");
        });
      },
    )
    .subscribe();
}

function stopMessageListener() {
  if (!supabase || !messageChannel) return;
  void supabase.removeChannel(messageChannel);
  messageChannel = null;
}

async function loadConversations() {
  if (!doctorRecord || !currentUser) return;
  const { data, error } = await supabase
    .from("conversations")
    .select("id, user_id, doctor_id, last_message, created_at, updated_at")
    .eq("doctor_id", currentUser.id)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  const rows = data ?? [];
  const userIds = [...new Set(rows.map((row) => row.user_id))];
  const namesById = new Map();
  if (userIds.length) {
    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, name, country_code")
      .in("id", userIds);
    if (profileError) throw profileError;
    for (const profile of profiles ?? []) {
      namesById.set(profile.id, {
        name: profile.name,
        country: countryNames.get(profile.country_code) || "",
      });
    }
  }
  conversations = rows.map((row) => ({
    id: row.id,
    data: {
      userId: row.user_id,
      doctorId: row.doctor_id,
      lastMessage: row.last_message,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      patientName: namesById.get(row.user_id)?.name || "",
      patientCountry: namesById.get(row.user_id)?.country || "",
    },
  }));
  renderConversations();
  if (
    currentConversationId &&
    !conversations.some((item) => item.id === currentConversationId)
  ) {
    currentConversationId = null;
    currentConversationData = null;
    stopMessageListener();
    messagesContainer.replaceChildren();
    selectedPatientName.textContent = "No patient selected";
    selectedPatientCountry.textContent = "Choose a consultation to see its details.";
    selectedPatientStatus.textContent = "Waiting for selection";
  }
}

function listenForConversations() {
  if (!supabase || !currentUser) return;
  stopListeners();
  void loadConversations().catch((error) => {
    console.error("Could not load conversations:", error);
    conversationList.textContent =
      "Unable to load conversations. Check your account permissions.";
  });
  conversationChannel = supabase
    .channel(`doctor-conversations-${currentUser.id}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "conversations",
        filter: `doctor_id=eq.${currentUser.id}`,
      },
      () => {
        void loadConversations().catch((error) => {
          console.error("Conversation refresh failed:", error);
          showToast("Unable to refresh conversations.");
        });
      },
    )
    .subscribe();
}

function showApplicationStatus(status) {
  authGate.hidden = false;
  chatEncryptionDialog.hidden = true;
  doctorApp.hidden = true;
  loginForm.hidden = true;
  signupForm.hidden = true;
  resendVerificationButton.hidden = true;
  applicationStatusPanel.hidden = false;
  authSubtitle.textContent = "Doctor account unavailable";
  applicationStatusTitle.textContent =
    status === "rejected" ? "Doctor account unavailable" : "Doctor account inactive";
  applicationStatusMessage.textContent =
    "This doctor account is not active. Contact Sikio-Chart support for help.";
  authHint.textContent = "";
  authError.textContent = "";
}

async function finishDoctorSignIn(user, password = null) {
  resendVerificationButton.hidden = true;
  currentUser = user;
  let { data: doctor, error } = await supabase
    .from("doctors")
    .select(
      "id, active, is_admin, application_status, photo_url, display_name, specialty, description, country_code",
    )
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw error;

  if (!doctor) {
    throw new Error(
      "No doctor profile is linked to this account. Create an account from the doctor portal.",
    );
  }

  if (!doctor.active) {
    showApplicationStatus(doctor.application_status);
    return;
  }

  doctorRecord = doctor;
  const encryption = await prepareDoctorEncryptionKey(user.id, password);
  if (encryption.state === "unlock") {
    showDoctorEncryptionUnlock(encryption.message);
    return;
  }
  if (encryption.state === "recovery") {
    showDoctorRecoveryKey(encryption.keyPair);
    return;
  }
  activateDoctorApp(user, doctor);
}

async function showAuthError(error) {
  console.error("Doctor portal authentication failed:", error);
  authGate.hidden = false;
  chatEncryptionDialog.hidden = true;
  doctorApp.hidden = true;
  applicationStatusPanel.hidden = true;
  loginForm.hidden = false;
  signupForm.hidden = true;
  authError.textContent = error?.message || "Unable to sign in.";
  if (currentUser && supabase) {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) console.error("Could not clear unauthorized session:", signOutError);
  }
}

function setAuthBusy(busy, button) {
  button.disabled = busy;
  button.textContent = busy ? "Please wait..." : button.dataset.label;
}

loginButton.dataset.label = "Sign in";
signupButton.dataset.label = "Create doctor account";
resendVerificationButton.dataset.label = "Resend verification email";

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) return;
  authError.textContent = "";
  authOperation = true;
  setAuthBusy(true, loginButton);
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: loginEmail.value.trim(),
      password: loginPassword.value,
    });
    if (error) throw error;
    if (!data.user) throw new Error("Supabase did not return a signed-in user.");
    await finishDoctorSignIn(data.user, loginPassword.value);
    loginPassword.value = "";
  } catch (error) {
    await showAuthError(error);
  } finally {
    authOperation = false;
    setAuthBusy(false, loginButton);
  }
});

createDoctorInviteButton.addEventListener("click", async () => {
  if (
    doctorInviteCode.value &&
    !window.confirm(
      "Generating a new batch will remove the current codes from this page. Have you copied them?",
    )
  ) {
    return;
  }
  doctorInviteError.textContent = "";
  doctorInviteMessage.textContent = "";
  createDoctorInviteButton.disabled = true;
  createDoctorInviteButton.textContent = "Generating...";
  try {
    const { data, error } = await supabase.rpc("admin_create_doctor_invites");
    if (error) throw error;
    if (
      !Array.isArray(data) ||
      data.length !== DOCTOR_INVITE_BATCH_SIZE ||
      data.some((code) => typeof code !== "string" || !/^[A-F0-9]{36}$/.test(code))
    ) {
      throw new Error(
        `Supabase did not return exactly ${DOCTOR_INVITE_BATCH_SIZE} valid invitation codes.`,
      );
    }
    doctorInviteCode.value = data.join("\n");
    doctorInviteCode.hidden = false;
    copyDoctorInviteButton.hidden = false;
    doctorInviteMessage.textContent =
      `${data.length} one-time codes generated. Copy and share them securely now; ` +
      "only hashes are stored in Supabase, and the codes cannot be retrieved after leaving this page.";
  } catch (error) {
    console.error("Could not create doctor invitation:", error);
    doctorInviteError.textContent =
      error instanceof Error ? error.message : "Could not create invitation code.";
  } finally {
    createDoctorInviteButton.disabled = false;
    createDoctorInviteButton.textContent = "Generate 30 codes";
  }
});

copyDoctorInviteButton.addEventListener("click", async () => {
  doctorInviteError.textContent = "";
  try {
    await navigator.clipboard.writeText(doctorInviteCode.value);
    doctorInviteMessage.textContent = `${DOCTOR_INVITE_BATCH_SIZE} invitation codes copied.`;
  } catch (error) {
    console.error("Could not copy doctor invitation:", error);
    doctorInviteCode.focus();
    doctorInviteCode.select();
    doctorInviteMessage.textContent =
      "Automatic copy is unavailable. The code is selected so you can copy it manually.";
  }
});

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) return;
  authError.textContent = "";
  applicationStatusPanel.hidden = true;
  if (!signupName.value.trim()) {
    authError.textContent = "Enter your full name.";
    return;
  }
  if (!signupCountry.value) {
    authError.textContent = "Choose the country where you practice.";
    return;
  }
  if (!signupSpecialty.value.trim()) {
    authError.textContent = "Enter your specialty or area of practice.";
    return;
  }
  if (!signupDescription.value.trim()) {
    authError.textContent = "Describe your experience and the support you provide.";
    return;
  }
  authOperation = true;
  setAuthBusy(true, signupButton);
  try {
    const userMetadata = {
      name: signupName.value.trim(),
      country_code: signupCountry.value,
      specialty: signupSpecialty.value.trim(),
      description: signupDescription.value.trim(),
      account_type: "doctor",
    };
    const { data, error } = await supabase.auth.signUp({
      email: signupEmail.value.trim(),
      password: signupPassword.value,
      options: {
        data: userMetadata,
      },
    });
    if (error) throw error;
    if (!data.user) throw new Error("Supabase did not return the new user.");
    if (data.session && data.user) {
      await finishDoctorSignIn(data.user, signupPassword.value);
      signupPassword.value = "";
    } else {
      signupPassword.value = "";
      signupForm.hidden = true;
      loginForm.hidden = false;
      resendVerificationButton.hidden = false;
      authSubtitle.textContent = "Verify your email to activate your doctor account.";
      authHint.textContent =
        "Check your inbox and spam folder. After verifying, sign in and set up secure chat to connect with patients. If the email does not arrive, use the button below.";
    }
  } catch (error) {
    signupPassword.value = "";
    if (
      error instanceof Error &&
      /confirmation email/i.test(error.message)
    ) {
      console.error("Doctor signup confirmation email could not be sent:", error);
      signupForm.hidden = true;
      loginForm.hidden = false;
      resendVerificationButton.hidden = false;
      authSubtitle.textContent = "Confirmation email could not be sent.";
      authHint.textContent =
        "Check Supabase Authentication > SMTP Settings. The default email service may only deliver to authorized team addresses. After SMTP is fixed, use Resend verification email below. If Supabase did not create the account, return to signup and try again.";
      authError.textContent = error.message;
    } else {
      await showAuthError(error);
    }
  } finally {
    authOperation = false;
    setAuthBusy(false, signupButton);
  }
});

showSignupButton.addEventListener("click", () => {
  applicationStatusPanel.hidden = true;
  resendVerificationButton.hidden = true;
  loginForm.hidden = true;
  signupForm.hidden = false;
  authSubtitle.textContent = "Create your doctor account.";
  authError.textContent = "";
});
showLoginButton.addEventListener("click", () => {
  applicationStatusPanel.hidden = true;
  resendVerificationButton.hidden = true;
  signupForm.hidden = true;
  loginForm.hidden = false;
  authSubtitle.textContent = "Sign in to manage your patient conversations.";
  authError.textContent = "";
});

chatEncryptionUnlockForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser || !doctorRecord) return;
  chatEncryptionError.textContent = "";
  const password = chatEncryptionPassword.value;
  const recoveryKey = chatEncryptionRecoveryInput.value
    .replace(/\s+/g, "")
    .toLowerCase();
  try {
    const encryption = await prepareDoctorEncryptionKey(
      currentUser.id,
      password,
      recoveryKey,
    );
    chatEncryptionPassword.value = "";
    if (encryption.state === "unlock") {
      throw new Error(encryption.message);
    }
    if (encryption.state === "recovery") {
      showDoctorRecoveryKey(encryption.keyPair);
      return;
    }
    activateDoctorApp(currentUser, doctorRecord);
  } catch (error) {
    console.error("Could not unlock doctor chat encryption:", error);
    chatEncryptionError.textContent =
      error instanceof Error ? error.message : "Could not unlock secure chat.";
  }
});

copyChatEncryptionRecoveryButton.addEventListener("click", async () => {
  chatEncryptionError.textContent = "";
  try {
    await navigator.clipboard.writeText(chatEncryptionRecoveryKey.value);
    showToast("Recovery key copied. Store it somewhere private.");
  } catch (error) {
    console.error("Could not copy the chat recovery key:", error);
    chatEncryptionRecoveryKey.focus();
    chatEncryptionRecoveryKey.select();
    chatEncryptionError.textContent =
      "Automatic copy is unavailable. The recovery key is selected so you can copy it manually.";
  }
});

confirmChatEncryptionRecoveryButton.addEventListener("click", () => {
  if (!currentUser || !doctorRecord || !doctorEncryptionKeyPair) return;
  localStorage.setItem(doctorRecoverySavedKey(currentUser.id), "true");
  activateDoctorApp(currentUser, doctorRecord);
});

editDoctorProfileButton.addEventListener("click", async () => {
  doctorProfileError.textContent = "";
  doctorPhotoFile.value = "";
  doctorPhotoPreview.hidden = true;
  if (doctorRecord?.photo_url) {
    try {
      const { data, error } = await supabase.storage
        .from("profile-photos")
        .createSignedUrl(doctorRecord.photo_url, 7 * 24 * 60 * 60);
      if (error) throw error;
      doctorPhotoPreview.src = data.signedUrl;
      doctorPhotoPreview.hidden = false;
    } catch (error) {
      console.error("Could not load the doctor profile photo:", error);
      doctorProfileError.textContent =
        "Could not load the current photo. You can still choose a new one.";
    }
  }
  doctorProfileDialog.hidden = false;
});

doctorPhotoFile.addEventListener("change", () => {
  const file = doctorPhotoFile.files?.[0];
  if (!file) return;
  if (!["image/jpeg", "image/png", "image/webp", "image/heic"].includes(file.type)) {
    doctorProfileError.textContent = "Choose a JPG, PNG, WebP, or HEIC image.";
    doctorPhotoFile.value = "";
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    doctorProfileError.textContent = "Profile photos must be 5 MB or smaller.";
    doctorPhotoFile.value = "";
    return;
  }
  doctorProfileError.textContent = "";
  doctorPhotoPreview.src = URL.createObjectURL(file);
  doctorPhotoPreview.hidden = false;
});

doctorProfileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = doctorPhotoFile.files?.[0];
  if (!file || !currentUser || !doctorRecord) {
    doctorProfileError.textContent = "Choose a profile photo before saving.";
    return;
  }
  doctorProfileError.textContent = "";
  saveDoctorProfileButton.disabled = true;
  saveDoctorProfileButton.textContent = "Saving...";
  let uploadedPath = null;
  const previousPath = doctorRecord.photo_url;
  try {
    const extension = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/heic": "heic",
    }[file.type];
    if (!extension || file.size > 5 * 1024 * 1024) {
      throw new Error("Choose a supported image no larger than 5 MB.");
    }
    uploadedPath = `${currentUser.id}/doctor-${Date.now()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("profile-photos")
      .upload(uploadedPath, file, {
        contentType: file.type,
        upsert: false,
      });
    if (uploadError) throw uploadError;

    const { data: signedPhoto, error: signedPhotoError } = await supabase.storage
      .from("profile-photos")
      .createSignedUrl(uploadedPath, 7 * 24 * 60 * 60);
    if (signedPhotoError) throw signedPhotoError;

    const { error: profileError } = await supabase
      .from("doctors")
      .update({ photo_url: uploadedPath })
      .eq("id", currentUser.id);
    if (profileError) throw profileError;

    doctorRecord = { ...doctorRecord, photo_url: uploadedPath };
    doctorPhotoPreview.src = signedPhoto.signedUrl;
    doctorProfileDialog.hidden = true;
    showToast("Professional profile photo saved.");

    if (previousPath) {
      const { error: cleanupError } = await supabase.storage
        .from("profile-photos")
        .remove([previousPath]);
      if (cleanupError) {
        console.error("Could not remove the previous doctor photo:", cleanupError);
        showToast("Photo saved, but the previous file could not be removed.");
      }
    }
  } catch (error) {
    if (uploadedPath) {
      const { error: cleanupError } = await supabase.storage
        .from("profile-photos")
        .remove([uploadedPath]);
      if (cleanupError) {
        console.error("Could not clean up an incomplete photo upload:", cleanupError);
      }
    }
    console.error("Could not save doctor profile photo:", error);
    doctorProfileError.textContent =
      error instanceof Error ? error.message : "Could not save the profile photo.";
  } finally {
    saveDoctorProfileButton.disabled = false;
    saveDoctorProfileButton.textContent = "Save photo";
  }
});

closeDoctorProfileButton.addEventListener("click", () => {
  doctorProfileDialog.hidden = true;
});

resendVerificationButton.addEventListener("click", async () => {
  const email = signupEmail.value.trim();
  if (!email || !supabase) {
    authError.textContent = "Enter the email address used to create your account.";
    return;
  }
  authError.textContent = "";
  authOperation = true;
  setAuthBusy(true, resendVerificationButton);
  try {
    const { error } = await supabase.auth.resend({ type: "signup", email });
    if (error) throw error;
    authSubtitle.textContent = "Verification email requested.";
    authHint.textContent =
      "Supabase accepted the resend request. Check your inbox and spam folder. If no email arrives, verify the SMTP settings.";
  } catch (error) {
    console.error("Could not resend doctor verification email:", error);
    authError.textContent =
      error instanceof Error ? error.message : "Could not resend verification email.";
  } finally {
    authOperation = false;
    setAuthBusy(false, resendVerificationButton);
  }
});

applicationSignOutButton.addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("Doctor application sign out failed:", error);
    authError.textContent = error.message;
  }
});

manageApplicationsButton.addEventListener("click", () => {
  adminApplicationsDialog.hidden = false;
  adminApplicationsError.textContent = "";
  doctorInviteError.textContent = "";
  doctorInviteMessage.textContent = "";
  void loadDoctorApplications().catch((error) => {
    console.error("Could not load doctor applications:", error);
    doctorApplications.replaceChildren();
    adminApplicationsError.textContent =
      error instanceof Error ? error.message : "Could not load doctor applications.";
  });
});

closeAdminApplicationsButton.addEventListener("click", () => {
  adminApplicationsDialog.hidden = true;
});
adminApplicationsDialog.addEventListener("click", (event) => {
  if (event.target === adminApplicationsDialog) {
    adminApplicationsDialog.hidden = true;
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !adminApplicationsDialog.hidden) {
    adminApplicationsDialog.hidden = true;
  }
});

refreshApplicationsButton.addEventListener("click", () => {
  void loadDoctorApplications().catch((error) => {
    console.error("Could not refresh doctor applications:", error);
    doctorApplications.replaceChildren();
    adminApplicationsError.textContent =
      error instanceof Error ? error.message : "Could not refresh doctor applications.";
  });
});

doctorApplications.addEventListener("click", (event) => {
  const button = event.target.closest("[data-review-action]");
  if (!button) return;
  const approve = button.dataset.reviewAction === "approve";
  if (
    !approve &&
    !window.confirm("Reject this doctor's application? They will not be able to access patient chats.")
  ) {
    return;
  }

  button.disabled = true;
  void supabase
    .rpc("admin_review_doctor_application", {
      target_doctor_id: button.dataset.doctorId,
      should_approve: approve,
    })
    .then(({ error }) => {
      if (error) throw error;
      showToast(approve ? "Doctor application approved." : "Doctor application rejected.");
      return loadDoctorApplications();
    })
    .catch((error) => {
      console.error("Could not review doctor application:", error);
      adminApplicationsError.textContent =
        error instanceof Error ? error.message : "Could not review application.";
      button.disabled = false;
    });
});

signOutButton.addEventListener("click", async () => {
  stopListeners();
  currentUser = null;
  doctorRecord = null;
  doctorEncryptionKeyPair = null;
  currentPeerPublicKey = null;
  currentConversationId = null;
  currentConversationData = null;
  conversations = [];
  messagesContainer.replaceChildren();
  conversationList.replaceChildren();
  chatEncryptionDialog.hidden = true;
  doctorProfileDialog.hidden = true;
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("Doctor sign out failed:", error);
    showToast("Could not sign out. Please try again.");
  }
});

conversationList.addEventListener("click", (event) => {
  const item = event.target.closest("[data-conversation-id]");
  if (item) {
    void selectConversation(item.dataset.conversationId).catch((error) => {
      console.error("Could not open conversation:", error);
      showToast("Could not open this conversation.");
    });
  }
});
searchInput.addEventListener("input", renderConversations);

async function sendMessage() {
  const text = messageInput.value.trim();
  if (
    !text ||
    !currentUser ||
    !currentConversationId ||
    !currentPeerPublicKey ||
    !doctorEncryptionKeyPair ||
    messageSending
  ) {
    return;
  }
  messageSending = true;
  sendButton.disabled = true;
  try {
    const now = new Date().toISOString();
    const encryptedText = await encryptChatMessage(
      text,
      currentPeerPublicKey,
      doctorEncryptionKeyPair,
      getWebRandomBytes,
    );
    const { error: conversationError } = await supabase
      .from("conversations")
      .update({ last_message: "Encrypted message", updated_at: now })
      .eq("id", currentConversationId);
    if (conversationError) throw conversationError;
    const { error } = await supabase.from("messages").insert({
      conversation_id: currentConversationId,
      sender: "doctor",
      sender_id: currentUser.id,
      receiver_id: currentConversationData.userId,
      text: encryptedText,
    });
    if (error) throw error;
    messageInput.value = "";
  } catch (error) {
    console.error("Doctor message could not be sent:", error);
    showToast(
      error instanceof Error
        ? error.message
        : "Message could not be encrypted or sent.",
    );
  } finally {
    messageSending = false;
    sendButton.disabled = !currentConversationId;
  }
}

sendButton.addEventListener("click", () => void sendMessage());
messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    void sendMessage();
  }
});

if (supabase) {
  supabase.auth.onAuthStateChange((_event, session) => {
    if (authOperation) return;
    if (!session?.user) {
      stopListeners();
      currentUser = null;
      doctorRecord = null;
      doctorEncryptionKeyPair = null;
      currentPeerPublicKey = null;
      manageApplicationsButton.hidden = true;
      chatEncryptionDialog.hidden = true;
      doctorProfileDialog.hidden = true;
      doctorApp.hidden = true;
      authGate.hidden = false;
      applicationStatusPanel.hidden = true;
      resendVerificationButton.hidden = true;
      loginForm.hidden = false;
      signupForm.hidden = true;
      authSubtitle.textContent = "Sign in to manage your patient conversations.";
      authHint.textContent =
        "Create a doctor account with your verified email and country. Set up secure chat after signing in to connect with patients.";
      return;
    }
    setTimeout(() => {
      void finishDoctorSignIn(session.user).catch(showAuthError);
    }, 0);
  });
}
