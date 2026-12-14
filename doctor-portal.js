// The standalone portal loads the Supabase client from its ESM CDN endpoint.
// eslint-disable-next-line import/no-unresolved
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const supabaseUrl = document.querySelector('meta[name="supabase-url"]')?.content;
const supabaseAnonKey = document.querySelector('meta[name="supabase-anon-key"]')?.content;
const placeholderValue = (value) =>
  !value || value.includes("__SUPABASE_");
let supabase = null;

if (!placeholderValue(supabaseUrl) && !placeholderValue(supabaseAnonKey)) {
  try {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
  } catch (error) {
    console.error("Could not initialize Supabase:", error);
  }
}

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
const signupCountryFlag = document.getElementById("signupCountryFlag");
const signupEmail = document.getElementById("signupEmail");
const signupPassword = document.getElementById("signupPassword");
const loginButton = document.getElementById("loginButton");
const signupButton = document.getElementById("signupButton");
const resendVerificationButton = document.getElementById("resendVerificationButton");
const showSignupButton = document.getElementById("showSignupButton");
const showLoginButton = document.getElementById("showLoginButton");
const doctorCountryFlag = document.getElementById("doctorCountryFlag");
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
const signOutButton = document.getElementById("signOutButton");
const conversationList = document.getElementById("conversationList");
const messagesContainer = document.getElementById("messages");
const patientTitle = document.getElementById("patientTitle");
const patientStatus = document.getElementById("patientStatus");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const attachButton = document.getElementById("attachButton");
const attachmentInput = document.getElementById("attachmentInput");
const recordButton = document.getElementById("recordButton");
const viewOnceButton = document.getElementById("viewOnceButton");
const recordingStatus = document.getElementById("recordingStatus");
const viewOnceDialog = document.getElementById("viewOnceDialog");
const viewOnceContent = document.getElementById("viewOnceContent");
const closeViewOnceButton = document.getElementById("closeViewOnceButton");
const searchInput = document.getElementById("searchInput");
const toast = document.getElementById("toast");
const toastText = document.getElementById("toastText");
const supabaseSetupMessage =
  "Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env, then build the doctor portal.";
const countryCodes =
  "AF AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BA BW BV BR IO BN BG BF BI KH CM CA CV KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE ET FK FO FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GN GW GY HT HM VA HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW SH KN LC PM VC WS SM ST SA SN SC SL SG SK SI SB SO ZA GS ES LK SD SR SJ SZ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UM UY UZ VU VE VN VG VI WF EH YE ZM ZW AX BQ CW GG IM JE ME BL MF RS SX SS XK";
const localizedCountries = new Intl.DisplayNames(["en"], { type: "region" });
function updateCountryFlag(image, countryCode) {
  const code = String(countryCode ?? "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) {
    image.hidden = true;
    image.removeAttribute("src");
    return;
  }

  const name = localizedCountries.of(code);
  if (!name || name === code) {
    image.hidden = true;
    image.removeAttribute("src");
    return;
  }

  image.alt = `${name} flag`;
  image.title = name;
  image.onerror = () => {
    console.error(`Could not load the ${name} flag image.`);
    image.hidden = true;
  };
  image.src = `https://flagcdn.com/w80/${code.toLowerCase()}.png`;
  image.hidden = false;
}

if (
  signupCountry.options.length === 1 &&
  signupCountry.textContent.includes("__COUNTRY_OPTIONS__")
) {
  const placeholderOption = signupCountry.options[0];
  signupCountry.replaceChildren(placeholderOption);
  const options = countryCodes
    .split(" ")
    .map((code) => [code, localizedCountries.of(code)])
    .filter(([, name]) => name)
    .sort((left, right) => left[1].localeCompare(right[1]));
  for (const [code, name] of options) {
    const flag = String.fromCodePoint(
      ...Array.from(code, (letter) => 127397 + letter.charCodeAt(0)),
    );
    const option = document.createElement("option");
    option.value = code;
    option.textContent = `${flag} ${name}`;
    signupCountry.append(option);
  }
}
const countryNames = new Map(
  Array.from(signupCountry.options).map((option) => [
    option.value,
    option.value
      ? localizedCountries.of(option.value) || option.textContent
      : option.textContent,
  ]),
);
signupCountry.addEventListener("change", () =>
  updateCountryFlag(signupCountryFlag, signupCountry.value),
);

authHint.textContent =
  "Create an account with your verified email and country. An administrator must approve your application before you can access patient chats.";

if (!supabase) {
  authError.textContent = supabaseSetupMessage;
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
let viewOnceEnabled = false;
let messageRenderSequence = 0;
let attachmentSending = false;
let recordingFinalizing = false;
let mediaRecorder = null;
let recordingStream = null;
let recordingChunks = [];
let recordingStartedAt = 0;
let recordingTimer = null;
let recordingTimeout = null;
let recordingViewOnce = false;
let viewOnceObjectUrl = null;

const CHAT_ATTACHMENT_BUCKET = "chat-attachments";
const MAX_CHAT_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MAX_VOICE_NOTE_MILLISECONDS = 5 * 60 * 1000;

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

const formatErrorMessage = (error, fallback) => {
  const message =
    error && typeof error.message === "string" ? error.message : fallback;
  const code = error && typeof error.code === "string" ? ` (code ${error.code})` : "";
  return `${message}${code}`;
};

const formatTime = (timestamp) => {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

function setViewOnceEnabled(enabled) {
  viewOnceEnabled = enabled;
  viewOnceButton.setAttribute("aria-pressed", String(enabled));
}

function isRecording() {
  return mediaRecorder?.state === "recording";
}

function updateComposerAvailability() {
  const unavailable =
    !currentConversationId ||
    messageSending ||
    attachmentSending ||
    recordingFinalizing;
  const recording = isRecording();
  attachButton.disabled = unavailable || recording;
  recordButton.disabled = unavailable;
  recordButton.classList.toggle("recording", recording);
  recordButton.setAttribute(
    "aria-label",
    recording ? "Stop and send voice note" : "Record a voice note",
  );
  recordButton.title = recording ? "Stop and send voice note" : "Record a voice note";
  viewOnceButton.disabled = unavailable || recording;
  messageInput.disabled = unavailable || recording;
  sendButton.disabled = unavailable || recording || !messageInput.value.trim();
}

function extensionForMimeType(mimeType) {
  const extensions = {
    "audio/3gpp": "3gp",
    "audio/aac": "aac",
    "audio/m4a": "m4a",
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
    "audio/ogg": "ogg",
    "audio/webm": "webm",
    "audio/x-m4a": "m4a",
    "image/heic": "heic",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  return extensions[mimeType] || "";
}

function reportAttachmentCleanupError(error) {
  console.error("Chat attachment cleanup failed:", error);
  showToast(formatErrorMessage(error, "Attachment cleanup failed."));
}

const formatDateTime = (timestamp) => {
  if (!timestamp) return "—";
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
};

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

async function renderMessages(items, conversationId = currentConversationId) {
  const renderSequence = ++messageRenderSequence;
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
    if (
      renderSequence !== messageRenderSequence ||
      conversationId !== currentConversationId
    ) {
      return;
    }
    const isDoctor = message.sender_id === currentUser?.id;
    const bubble = document.createElement("div");
    bubble.className = `message ${isDoctor ? "doctor" : "patient"}`;
    const body = document.createElement("div");
    body.className = "message-text";

    if (message.view_once) {
      if (message.viewed_at || message.deleted) {
        body.textContent = "Opened once";
      } else if (isDoctor) {
        body.textContent =
          message.message_type === "image"
            ? "View-once photo sent"
            : message.message_type === "audio"
              ? "View-once voice note sent"
              : "View-once message sent";
      } else {
        const openButton = document.createElement("button");
        openButton.type = "button";
        openButton.className = "message-view-once-button";
        openButton.innerHTML = '<i class="fa-solid fa-eye"></i><span>Open once</span>';
        openButton.addEventListener("click", () => {
          openButton.disabled = true;
          void openViewOnceMessage(message).catch((error) => {
            console.error("View-once message could not be opened:", error);
            showToast(formatErrorMessage(error, "Could not open this message."));
            openButton.disabled = false;
          });
        });
        body.append(openButton);
      }
    } else if (message.deleted) {
      body.textContent = "Message deleted";
    } else if (message.message_type === "image" && message.attachment_path) {
      try {
        const { data, error } = await supabase.storage
          .from(CHAT_ATTACHMENT_BUCKET)
          .createSignedUrl(message.attachment_path, 60 * 60);
        if (error) throw error;
        const image = document.createElement("img");
        image.className = "message-attachment-image";
        image.src = data.signedUrl;
        image.alt = "Image attachment";
        body.append(image);
      } catch (error) {
        console.error("Chat image could not be loaded:", error);
        body.textContent = "Image unavailable";
      }
    } else if (message.message_type === "audio" && message.attachment_path) {
      try {
        const { data, error } = await supabase.storage
          .from(CHAT_ATTACHMENT_BUCKET)
          .createSignedUrl(message.attachment_path, 60 * 60);
        if (error) throw error;
        const audio = document.createElement("audio");
        audio.className = "message-attachment-audio";
        audio.controls = true;
        audio.preload = "metadata";
        audio.src = data.signedUrl;
        body.append(audio);
      } catch (error) {
        console.error("Voice note could not be loaded:", error);
        body.textContent = "Voice note unavailable";
      }
    } else {
      body.textContent = message.text || "";
    }
    if (
      renderSequence !== messageRenderSequence ||
      conversationId !== currentConversationId
    ) {
      return;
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
    bubble.append(body, footer);
    messagesContainer.append(bubble);
  }
  if (renderSequence === messageRenderSequence) {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }
}

async function loadMessages(conversationId) {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  if (currentConversationId !== conversationId) return;
  await renderMessages(data ?? [], conversationId);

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
  if (isRecording() || recordingFinalizing || attachmentSending || messageSending) {
    showToast("Finish the current message before switching conversations.");
    return;
  }
  const selected = conversations.find((item) => item.id === conversationId);
  if (!selected) return;
  currentConversationId = selected.id;
  currentConversationData = selected.data;
  renderConversations();
  messageInput.value = "";
  setViewOnceEnabled(false);
  updateComposerAvailability();
  patientStatus.textContent = selected.data.patientCountry
    ? `Patient country: ${selected.data.patientCountry}`
    : "Sikio-Chart support conversation";
  patientTitle.textContent = selected.data.patientName || "Patient";
  stopMessageListener();

  const { data: patient, error: patientError } = await supabase
    .from("profiles")
    .select("name")
    .eq("id", selected.data.userId)
    .maybeSingle();
  if (patientError) console.warn("Patient profile is not available:", patientError);
  if (currentConversationId === selected.id && patient?.name) {
    patientTitle.textContent = patient.name;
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
    updateComposerAvailability();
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
  const isPending = status === "pending";
  const isRejected = status === "rejected";
  authGate.hidden = false;
  doctorApp.hidden = true;
  loginForm.hidden = true;
  signupForm.hidden = true;
  resendVerificationButton.hidden = true;
  applicationStatusPanel.hidden = false;
  authSubtitle.textContent = "Doctor account review";
  applicationStatusTitle.textContent = isPending
    ? "Application pending"
    : isRejected
      ? "Application not approved"
      : "Account inactive";
  applicationStatusMessage.textContent = isPending
    ? "Your email is verified. An administrator must approve your application before you can access patient chats. Sign in again after approval."
    : isRejected
      ? "Your application was not approved. Please contact the Sikio-Chart administrator if you think this is a mistake."
      : "This doctor account is inactive. Please contact the Sikio-Chart administrator.";
  authHint.textContent = "";
  authError.textContent = "";
}

async function finishDoctorSignIn(user) {
  resendVerificationButton.hidden = true;
  currentUser = user;
  let { data: doctor, error } = await supabase
    .from("doctors")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw error;

  if (!doctor) {
    const { error: applicationError } = await supabase.rpc(
      "submit_doctor_application",
      {
        applicant_name:
          user.user_metadata?.name || user.email?.split("@")[0] || "Doctor",
        applicant_country_code: user.user_metadata?.country_code,
      },
    );
    if (applicationError) throw applicationError;
    const result = await supabase
      .from("doctors")
      .select("*")
      .eq("id", user.id)
      .single();
    doctor = result.data;
    error = result.error;
    if (error) throw error;
  }

  if (!doctor.active) {
    showApplicationStatus(doctor.application_status);
    return;
  }

  doctorRecord = doctor;
  updateCountryFlag(doctorCountryFlag, doctor.country_code);
  authGate.hidden = true;
  applicationStatusPanel.hidden = true;
  resendVerificationButton.hidden = true;
  doctorApp.hidden = false;
  manageApplicationsButton.hidden = !doctor.is_admin;
  patientStatus.textContent = user.email || "Doctor account";
  listenForConversations();
}

async function showAuthError(error) {
  console.error("Doctor portal authentication failed:", error);
  authGate.hidden = false;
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
  if (!supabase) {
    authError.textContent = supabaseSetupMessage;
    return;
  }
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
    await finishDoctorSignIn(data.user);
  } catch (error) {
    await showAuthError(error);
  } finally {
    authOperation = false;
    setAuthBusy(false, loginButton);
  }
});

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) {
    authError.textContent = supabaseSetupMessage;
    return;
  }
  authError.textContent = "";
  applicationStatusPanel.hidden = true;
  if (!signupName.value.trim()) {
    authError.textContent = "Enter your full name.";
    return;
  }
  if (!signupCountry.value) {
    authError.textContent = "Choose your country to receive matching patient referrals.";
    return;
  }
  authOperation = true;
  setAuthBusy(true, signupButton);
  try {
    const { data, error } = await supabase.auth.signUp({
      email: signupEmail.value.trim(),
      password: signupPassword.value,
      options: {
        data: {
          name: signupName.value.trim(),
          country_code: signupCountry.value,
        },
      },
    });
    if (error) throw error;
    if (!data.user) throw new Error("Supabase did not return the new user.");
    if (data.session && data.user) {
      await finishDoctorSignIn(data.user);
    } else {
      signupForm.hidden = true;
      loginForm.hidden = false;
      resendVerificationButton.hidden = false;
      authSubtitle.textContent = "Verify your email to submit your doctor application.";
      authHint.textContent =
        "Check your inbox and spam folder. If the email does not arrive, use the button below. After verifying, sign in here; an administrator must approve your application before you can access patient chats.";
    }
  } catch (error) {
    await showAuthError(error);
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
    authHint.textContent =
      "A new verification email was requested. Check your inbox and spam folder.";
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
  if (isRecording()) {
    showToast("Stop and send the voice note before signing out.");
    return;
  }
  stopListeners();
  currentUser = null;
  doctorRecord = null;
  currentConversationId = null;
  currentConversationData = null;
  conversations = [];
  messagesContainer.replaceChildren();
  conversationList.replaceChildren();
  updateComposerAvailability();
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

async function openViewOnceMessage(message) {
  if (
    !currentUser ||
    message.receiver_id !== currentUser.id ||
    message.conversation_id !== currentConversationId
  ) {
    throw new Error("This view-once message is no longer available.");
  }

  let downloadedUrl = null;
  try {
    if (message.message_type !== "text") {
      if (!message.attachment_path) {
        throw new Error("The view-once attachment path is missing.");
      }
      const { data: blob, error: downloadError } = await supabase.storage
        .from(CHAT_ATTACHMENT_BUCKET)
        .download(message.attachment_path);
      if (downloadError) throw downloadError;
      if (!blob) throw new Error("The view-once attachment is unavailable.");
      downloadedUrl = URL.createObjectURL(blob);
    }

    const { data, error } = await supabase.rpc("consume_view_once_message", {
      p_message_id: message.id,
    });
    if (error) throw error;
    const consumed = Array.isArray(data) ? data[0] : data;
    if (
      !consumed ||
      !["text", "image", "audio"].includes(consumed.message_type)
    ) {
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
        const { data: removed, error: removeError } = await supabase.storage
          .from(CHAT_ATTACHMENT_BUCKET)
          .remove([consumed.attachment_path]);
        if (removeError) throw removeError;
        if (!removed?.length) {
          throw new Error("The attachment was not removed from storage.");
        }
      } catch (cleanupError) {
        reportAttachmentCleanupError(cleanupError);
      }
    }

    viewOnceContent.replaceChildren();
    if (consumed.message_type === "text") {
      const text = document.createElement("div");
      text.textContent = consumed.content;
      viewOnceContent.append(text);
    } else if (consumed.message_type === "image" && downloadedUrl) {
      const image = document.createElement("img");
      image.src = downloadedUrl;
      image.alt = "View-once image";
      viewOnceContent.append(image);
    } else if (consumed.message_type === "audio" && downloadedUrl) {
      const audio = document.createElement("audio");
      audio.src = downloadedUrl;
      audio.controls = true;
      audio.preload = "metadata";
      viewOnceContent.append(audio);
    }

    viewOnceObjectUrl = downloadedUrl;
    downloadedUrl = null;
    viewOnceDialog.showModal();
    try {
      await loadMessages(currentConversationId);
    } catch (refreshError) {
      console.error("Consumed message refresh failed:", refreshError);
      showToast("Message opened, but the chat could not refresh.");
    }
  } catch (error) {
    if (downloadedUrl) URL.revokeObjectURL(downloadedUrl);
    throw error;
  }
}

async function sendChatAttachment(file, messageType, useViewOnce = viewOnceEnabled) {
  if (!file || !currentUser || !currentConversationId || !currentConversationData) {
    showToast("Select a patient before sending an attachment.");
    return;
  }
  const targetConversationId = currentConversationId;
  const targetPatientId = currentConversationData.userId;

  const fileExtension = file.name?.split(".").pop()?.toLowerCase() || "";
  const extensionMimeTypes = {
    aac: "audio/aac",
    "3gp": "audio/3gpp",
    heic: "image/heic",
    jpeg: "image/jpeg",
    jpg: "image/jpeg",
    m4a: "audio/mp4",
    mp3: "audio/mpeg",
    mp4: "audio/mp4",
    ogg: "audio/ogg",
    png: "image/png",
    webm: "audio/webm",
    webp: "image/webp",
  };
  let contentType = (file.type || extensionMimeTypes[fileExtension] || "")
    .split(";")[0]
    .toLowerCase();
  if (contentType === "image/jpg") contentType = "image/jpeg";
  const allowedTypes =
    messageType === "image"
      ? ["image/jpeg", "image/png", "image/webp", "image/heic"]
      : [
          "audio/3gpp",
          "audio/aac",
          "audio/m4a",
          "audio/mp4",
          "audio/mpeg",
          "audio/ogg",
          "audio/webm",
          "audio/x-m4a",
        ];
  if (!allowedTypes.includes(contentType)) {
    showToast(`Unsupported ${messageType} attachment format.`);
    return;
  }
  if (file.size < 1 || file.size > MAX_CHAT_ATTACHMENT_BYTES) {
    showToast("Attachments must be between 1 byte and 10 MB.");
    return;
  }

  attachmentSending = true;
  updateComposerAvailability();
  let attachmentPath = null;
  let messagePersisted = false;
  try {
    const extension = extensionForMimeType(contentType);
    if (!extension) throw new Error("Unsupported attachment file extension.");
    const randomSuffix =
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2);
    attachmentPath = `${currentUser.id}/${Date.now()}-${randomSuffix}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from(CHAT_ATTACHMENT_BUCKET)
      .upload(attachmentPath, file, {
        contentType,
        cacheControl: "3600",
        upsert: false,
      });
    if (uploadError) throw uploadError;

    if (useViewOnce) {
      const { data, error } = await supabase.rpc("send_view_once_message", {
        p_conversation_id: targetConversationId,
        p_receiver_id: targetPatientId,
        p_message_type: messageType,
        p_text: null,
        p_attachment_path: attachmentPath,
      });
      if (error) throw error;
      if (typeof data !== "string") {
        throw new Error("Supabase did not return the sent message ID.");
      }
    } else {
      const { error: conversationError } = await supabase
        .from("conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", targetConversationId);
      if (conversationError) throw conversationError;

      const { error } = await supabase.from("messages").insert({
        conversation_id: targetConversationId,
        sender: "doctor",
        sender_id: currentUser.id,
        receiver_id: targetPatientId,
        text: messageType === "image" ? "Photo" : "Voice note",
        message_type: messageType,
        attachment_path: attachmentPath,
        view_once: false,
      });
      if (error) throw error;
    }
    messagePersisted = true;
    messageInput.value = "";
    attachmentInput.value = "";
    setViewOnceEnabled(false);
  } catch (error) {
    if (attachmentPath && !messagePersisted) {
      try {
        const { error: cleanupError } = await supabase.storage
          .from(CHAT_ATTACHMENT_BUCKET)
          .remove([attachmentPath]);
        if (cleanupError) throw cleanupError;
      } catch (cleanupError) {
        reportAttachmentCleanupError(cleanupError);
      }
    }
    console.error("Doctor attachment could not be sent:", error);
    showToast(formatErrorMessage(error, "Attachment could not be sent."));
  } finally {
    attachmentSending = false;
    updateComposerAvailability();
  }

  if (messagePersisted && currentConversationId === targetConversationId) {
    try {
      await loadMessages(targetConversationId);
    } catch (error) {
      console.error("Sent attachment could not be refreshed:", error);
      showToast("Attachment sent, but the chat could not refresh.");
    }
  }
}

function updateRecordingTime() {
  if (!recordingStartedAt) return;
  const elapsed = Math.floor((Date.now() - recordingStartedAt) / 1000);
  recordingStatus.textContent = `Recording ${Math.floor(elapsed / 60)}:${String(
    elapsed % 60,
  ).padStart(2, "0")} / 5:00`;
}

async function startVoiceRecording() {
  if (recordingFinalizing) {
    showToast("Wait for the previous voice note to finish sending.");
    return;
  }
  if (!currentConversationId || !currentUser) {
    showToast("Select a patient before recording a voice note.");
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    showToast("Voice recording is not supported by this browser.");
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recordingStream = stream;
    const supportedType = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
    ].find((type) => MediaRecorder.isTypeSupported(type));
    const activeRecorder = new MediaRecorder(
      stream,
      supportedType ? { mimeType: supportedType } : undefined,
    );
    mediaRecorder = activeRecorder;
    recordingChunks = [];
    recordingViewOnce = viewOnceEnabled;
    recordingStartedAt = Date.now();
    recordingStatus.hidden = false;
    updateRecordingTime();

    activeRecorder.addEventListener("dataavailable", (event) => {
      if (event.data.size) recordingChunks.push(event.data);
    });
    activeRecorder.addEventListener(
      "stop",
      () => {
        recordingFinalizing = true;
        if (recordingTimer) clearInterval(recordingTimer);
        if (recordingTimeout) clearTimeout(recordingTimeout);
        recordingTimer = null;
        recordingTimeout = null;
        recordingStartedAt = 0;
        recordingStatus.hidden = true;
        if (stream) {
          stream.getTracks().forEach((track) => track.stop());
        }
        if (recordingStream === stream) {
          recordingStream = null;
        }
        const type =
          activeRecorder.mimeType || recordingChunks[0]?.type || "audio/webm";
        const blob = new Blob(recordingChunks, { type });
        if (mediaRecorder === activeRecorder) mediaRecorder = null;
        recordingChunks = [];
        updateComposerAvailability();
        void sendChatAttachment(blob, "audio", recordingViewOnce).finally(() => {
          recordingFinalizing = false;
          updateComposerAvailability();
        });
      },
      { once: true },
    );
    activeRecorder.start(250);
    updateComposerAvailability();
    recordingTimer = setInterval(updateRecordingTime, 250);
    recordingTimeout = setTimeout(
      stopVoiceRecording,
      MAX_VOICE_NOTE_MILLISECONDS,
    );
  } catch (error) {
    if (recordingStream) {
      recordingStream.getTracks().forEach((track) => track.stop());
      recordingStream = null;
    }
    mediaRecorder = null;
    recordingStatus.hidden = true;
    recordingStartedAt = 0;
    updateComposerAvailability();
    console.error("Doctor voice recording could not start:", error);
    showToast(formatErrorMessage(error, "Could not start voice recording."));
  }
}

function stopVoiceRecording() {
  if (!isRecording()) return;
  try {
    mediaRecorder.stop();
  } catch (error) {
    console.error("Doctor voice recording could not stop:", error);
    showToast(formatErrorMessage(error, "Could not stop voice recording."));
  }
}

async function sendMessage() {
  const text = messageInput.value.trim();
  if (
    !text ||
    !currentUser ||
    !currentConversationId ||
    !currentConversationData ||
    messageSending
  ) {
    return;
  }
  const sentConversationId = currentConversationId;
  const targetPatientId = currentConversationData.userId;
  const useViewOnce = viewOnceEnabled;
  messageSending = true;
  updateComposerAvailability();
  let messagePersisted = false;
  try {
    if (useViewOnce) {
      const { data, error } = await supabase.rpc("send_view_once_message", {
        p_conversation_id: sentConversationId,
        p_receiver_id: targetPatientId,
        p_message_type: "text",
        p_text: text,
        p_attachment_path: null,
      });
      if (error) throw error;
      if (typeof data !== "string") {
        throw new Error("Supabase did not return the sent message ID.");
      }
    } else {
      const { error: conversationError } = await supabase
        .from("conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", sentConversationId);
      if (conversationError) throw conversationError;
      const { error } = await supabase.from("messages").insert({
        conversation_id: sentConversationId,
        sender: "doctor",
        sender_id: currentUser.id,
        receiver_id: targetPatientId,
        text,
        message_type: "text",
        attachment_path: null,
        view_once: false,
      });
      if (error) throw error;
    }
    messagePersisted = true;
    messageInput.value = "";
    setViewOnceEnabled(false);
  } catch (error) {
    console.error("Doctor message could not be sent:", error);
    showToast(formatErrorMessage(error, "Message could not be sent."));
  } finally {
    messageSending = false;
    updateComposerAvailability();
  }
  if (messagePersisted && currentConversationId === sentConversationId) {
    try {
      await loadMessages(sentConversationId);
    } catch (error) {
      console.error("Sent message could not be refreshed:", error);
      showToast("Message sent, but the chat could not refresh.");
    }
  }
}

sendButton.addEventListener("click", () => void sendMessage());
viewOnceButton.addEventListener("click", () =>
  setViewOnceEnabled(!viewOnceEnabled),
);
attachButton.addEventListener("click", () => attachmentInput.click());
attachmentInput.addEventListener("change", () => {
  const file = attachmentInput.files?.[0];
  attachmentInput.value = "";
  if (file) void sendChatAttachment(file, "image");
});
recordButton.addEventListener("click", () => {
  if (isRecording()) stopVoiceRecording();
  else void startVoiceRecording();
});
messageInput.addEventListener("input", updateComposerAvailability);
messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    void sendMessage();
  }
});
closeViewOnceButton.addEventListener("click", () => viewOnceDialog.close());
viewOnceDialog.addEventListener("close", () => {
  if (viewOnceObjectUrl) URL.revokeObjectURL(viewOnceObjectUrl);
  viewOnceObjectUrl = null;
  viewOnceContent.replaceChildren();
});

if (supabase) {
  supabase.auth.onAuthStateChange((_event, session) => {
    if (authOperation) return;
    if (!session?.user) {
      stopListeners();
      currentUser = null;
      doctorRecord = null;
      currentConversationId = null;
      currentConversationData = null;
      conversations = [];
      messagesContainer.replaceChildren();
      conversationList.replaceChildren();
      updateComposerAvailability();
      manageApplicationsButton.hidden = true;
      doctorApp.hidden = true;
      authGate.hidden = false;
      applicationStatusPanel.hidden = true;
      resendVerificationButton.hidden = true;
      loginForm.hidden = false;
      signupForm.hidden = true;
      authSubtitle.textContent = "Sign in to manage your patient conversations.";
      authHint.textContent =
        "Create an account with your verified email and country. An administrator must approve your application before you can access patient chats.";
      return;
    }
    setTimeout(() => {
      void finishDoctorSignIn(session.user).catch(showAuthError);
    }, 0);
  });
}
