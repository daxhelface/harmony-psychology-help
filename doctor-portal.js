// The standalone portal loads the Supabase client from its ESM CDN endpoint.
// eslint-disable-next-line import/no-unresolved
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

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
const signupCode = document.getElementById("signupCode");
const signupEmail = document.getElementById("signupEmail");
const signupPassword = document.getElementById("signupPassword");
const loginButton = document.getElementById("loginButton");
const signupButton = document.getElementById("signupButton");
const showSignupButton = document.getElementById("showSignupButton");
const showLoginButton = document.getElementById("showLoginButton");
const inviteDoctorButton = document.getElementById("inviteDoctorButton");
const manageInvitesButton = document.getElementById("manageInvitesButton");
const inviteDialog = document.getElementById("inviteDialog");
const inviteForm = document.getElementById("inviteForm");
const inviteEmail = document.getElementById("inviteEmail");
const createInviteButton = document.getElementById("createInviteButton");
const inviteResult = document.getElementById("inviteResult");
const inviteCode = document.getElementById("inviteCode");
const inviteLink = document.getElementById("inviteLink");
const inviteError = document.getElementById("inviteError");
const closeInviteButton = document.getElementById("closeInviteButton");
const closeInviteResultButton = document.getElementById("closeInviteResultButton");
const copyInviteLinkButton = document.getElementById("copyInviteLinkButton");
const copyInviteCodeButton = document.getElementById("copyInviteCodeButton");
const adminInvitesDialog = document.getElementById("adminInvitesDialog");
const closeAdminInvitesButton = document.getElementById("closeAdminInvitesButton");
const refreshInvitesButton = document.getElementById("refreshInvitesButton");
const inviteRecords = document.getElementById("inviteRecords");
const adminInvitesError = document.getElementById("adminInvitesError");
const signOutButton = document.getElementById("signOutButton");
const conversationList = document.getElementById("conversationList");
const messagesContainer = document.getElementById("messages");
const patientTitle = document.getElementById("patientTitle");
const patientStatus = document.getElementById("patientStatus");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const searchInput = document.getElementById("searchInput");
const toast = document.getElementById("toast");
const toastText = document.getElementById("toastText");
const countryNames = new Map(
  Array.from(signupCountry.options).map((option) => [option.value, option.textContent]),
);

const inviteStorageKey = "sikioDoctorInvite";
const params = new URLSearchParams(window.location.search);
const inviteFromLink =
  params.get("invite") ||
  new URLSearchParams(window.location.hash.slice(1)).get("invite");
const isValidInviteToken = (token) =>
  typeof token === "string" && /^[a-f0-9]{64}$/i.test(token);
const savedInviteToken = sessionStorage.getItem(inviteStorageKey);
let inviteToken = isValidInviteToken(inviteFromLink)
  ? inviteFromLink
  : isValidInviteToken(savedInviteToken)
    ? savedInviteToken
    : null;

if (inviteFromLink && !isValidInviteToken(inviteFromLink)) {
  authError.textContent = "This invitation link is invalid. Ask the administrator for a new one.";
} else if (inviteToken) {
  signupCode.value = inviteToken;
  sessionStorage.setItem(inviteStorageKey, inviteToken);
  loginForm.hidden = true;
  signupForm.hidden = false;
  authSubtitle.textContent =
    "Use your assigned one-time doctor invitation to create your account.";
  authHint.textContent = "The invitation is tied to your email and can only be used once.";
} else {
  authHint.textContent =
    "Doctor registration requires a one-time invitation from the Sikio-Chart administrator.";
}
if (inviteFromLink) {
  const cleanUrl = new URL(window.location.href);
  cleanUrl.searchParams.delete("invite");
  cleanUrl.hash = "";
  window.history.replaceState({}, "", cleanUrl);
}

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

async function loadDoctorInvites() {
  adminInvitesError.textContent = "";
  inviteRecords.replaceChildren();
  const loading = document.createElement("p");
  loading.className = "invite-description";
  loading.textContent = "Loading invitations...";
  inviteRecords.append(loading);

  const { data, error } = await supabase.rpc("admin_list_doctor_invites");
  if (error) throw error;

  inviteRecords.replaceChildren();
  if (!data?.length) {
    const empty = document.createElement("p");
    empty.className = "invite-description";
    empty.textContent = "No doctor invitations yet.";
    inviteRecords.append(empty);
    return;
  }

  for (const invite of data) {
    const record = document.createElement("article");
    record.className = "invite-record";
    record.setAttribute("role", "listitem");

    const heading = document.createElement("div");
    heading.className = "invite-record-heading";
    const person = document.createElement("div");
    const name = document.createElement("div");
    name.className = "invite-record-name";
    name.textContent = invite.doctor_name || "Awaiting doctor signup";
    const email = document.createElement("div");
    email.className = "invite-record-email";
    email.textContent = invite.invited_email;
    person.append(name, email);

    const status = document.createElement("span");
    const validStatuses = ["pending", "used", "expired"];
    const statusValue = validStatuses.includes(invite.invite_status)
      ? invite.invite_status
      : "unknown";
    status.className = "invite-status";
    status.dataset.status = statusValue;
    status.textContent = statusValue;
    heading.append(person, status);
    record.append(heading);

    const countryName =
      countryNames.get(invite.doctor_country_code) ||
      invite.doctor_country_code ||
      "";
    if (countryName) {
      const country = document.createElement("div");
      country.className = "invite-record-country";
      country.textContent = `Country: ${countryName}`;
      record.append(country);
    }

    const created = document.createElement("div");
    created.className = "invite-record-meta";
    created.textContent = `Invited: ${formatDateTime(invite.created_at)} · Expires: ${formatDateTime(invite.expires_at)}`;
    record.append(created);
    if (invite.used_at) {
      const used = document.createElement("div");
      used.className = "invite-record-meta";
      used.textContent = `Activated: ${formatDateTime(invite.used_at)}`;
      record.append(used);
    }
    inviteRecords.append(record);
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

function renderMessages(items) {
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
    text.textContent = message.deleted ? "Message deleted" : message.text;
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
  renderMessages(data ?? []);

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
  renderConversations();
  messageInput.disabled = false;
  sendButton.disabled = false;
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

async function finishDoctorSignIn(user) {
  currentUser = user;
  let { data: doctor, error } = await supabase
    .from("doctors")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw error;

  if (!doctor && inviteToken) {
    const { error: redeemError } = await supabase.rpc("redeem_doctor_invite", {
      invite_token: inviteToken,
      doctor_name: user.user_metadata?.name || user.email?.split("@")[0] || "Doctor",
      doctor_country_code: user.user_metadata?.country_code,
    });
    if (redeemError) throw redeemError;
    const result = await supabase
      .from("doctors")
      .select("*")
      .eq("id", user.id)
      .single();
    doctor = result.data;
    error = result.error;
    if (error) throw error;
  }
  if (!doctor || !doctor.active) {
    throw new Error(
      "This account is not activated for the doctor portal. Use the invitation assigned to your email.",
    );
  }

  doctorRecord = doctor;
  sessionStorage.removeItem(inviteStorageKey);
  inviteToken = null;
  signupCode.value = "";
  authGate.hidden = true;
  doctorApp.hidden = false;
  inviteDoctorButton.hidden = !doctor.is_admin;
  manageInvitesButton.hidden = !doctor.is_admin;
  patientStatus.textContent = user.email || "Doctor account";
  listenForConversations();
}

async function showAuthError(error) {
  console.error("Doctor portal authentication failed:", error);
  authGate.hidden = false;
  doctorApp.hidden = true;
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
  if (!supabase) return;
  authError.textContent = "";
  const token = signupCode.value.trim();
  if (!isValidInviteToken(token)) {
    authError.textContent = "Enter the one-time doctor invitation you were given.";
    return;
  }
  if (!signupCountry.value) {
    authError.textContent = "Choose your country to receive matching patient referrals.";
    return;
  }
  inviteToken = token;
  sessionStorage.setItem(inviteStorageKey, token);
  authOperation = true;
  setAuthBusy(true, signupButton);
  try {
    const { error } = await supabase.auth.signUp({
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
    authError.textContent =
      "Check your email and verify your address. Then return here and sign in to activate your doctor account.";
  } catch (error) {
    await showAuthError(error);
  } finally {
    authOperation = false;
    setAuthBusy(false, signupButton);
  }
});

showSignupButton.addEventListener("click", () => {
  loginForm.hidden = true;
  signupForm.hidden = false;
  authError.textContent = "";
});
showLoginButton.addEventListener("click", () => {
  signupForm.hidden = true;
  loginForm.hidden = false;
  authError.textContent = "";
});

inviteDoctorButton.addEventListener("click", () => {
  inviteEmail.value = "";
  inviteError.textContent = "";
  inviteForm.hidden = false;
  inviteResult.hidden = true;
  inviteDialog.hidden = false;
  inviteEmail.focus();
});

function closeInviteDialog() {
  inviteDialog.hidden = true;
  inviteCode.value = "";
  inviteLink.value = "";
  inviteError.textContent = "";
  inviteForm.hidden = false;
  inviteResult.hidden = true;
}

closeInviteButton.addEventListener("click", closeInviteDialog);
closeInviteResultButton.addEventListener("click", closeInviteDialog);
inviteDialog.addEventListener("click", (event) => {
  if (event.target === inviteDialog) closeInviteDialog();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !inviteDialog.hidden) closeInviteDialog();
  if (event.key === "Escape" && !adminInvitesDialog.hidden) {
    adminInvitesDialog.hidden = true;
  }
});

inviteForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) return;
  inviteError.textContent = "";
  const email = inviteEmail.value.trim().toLowerCase();
  createInviteButton.disabled = true;
  createInviteButton.textContent = "Generating...";
  inviteDoctorButton.disabled = true;
  try {
    const { data, error } = await supabase.rpc("create_doctor_invite", {
      invited_email: email,
    });
    if (error) throw error;
    const invite = Array.isArray(data) ? data[0] : data;
    if (!invite?.token || invite.email !== email) {
      throw new Error("The generated invitation could not be verified.");
    }
    const signupUrl = new URL(window.location.href);
    signupUrl.search = "";
    signupUrl.hash = `invite=${encodeURIComponent(invite.token)}`;
    inviteCode.value = invite.token;
    inviteLink.value = signupUrl.toString();
    inviteForm.hidden = true;
    inviteResult.hidden = false;
  } catch (error) {
    console.error("Could not create doctor invitation:", error);
    inviteError.textContent =
      error instanceof Error ? error.message : "Could not create invitation.";
  } finally {
    createInviteButton.disabled = false;
    createInviteButton.textContent = "Generate invitation";
    inviteDoctorButton.disabled = false;
  }
});

async function copyInviteValue(input, label) {
  try {
    await navigator.clipboard.writeText(input.value);
    showToast(`${label} copied.`);
  } catch (error) {
    console.error(`Could not copy doctor ${label.toLowerCase()}:`, error);
    input.focus();
    input.select();
    showToast("Copy was blocked. The text is selected so you can copy it manually.");
  }
}

copyInviteLinkButton.addEventListener("click", () =>
  void copyInviteValue(inviteLink, "Signup link"),
);
copyInviteCodeButton.addEventListener("click", () =>
  void copyInviteValue(inviteCode, "Invitation code"),
);

manageInvitesButton.addEventListener("click", () => {
  adminInvitesDialog.hidden = false;
  adminInvitesError.textContent = "";
  void loadDoctorInvites().catch((error) => {
    console.error("Could not load doctor invitations:", error);
    inviteRecords.replaceChildren();
    adminInvitesError.textContent =
      error instanceof Error ? error.message : "Could not load doctor invitations.";
  });
});

closeAdminInvitesButton.addEventListener("click", () => {
  adminInvitesDialog.hidden = true;
});
adminInvitesDialog.addEventListener("click", (event) => {
  if (event.target === adminInvitesDialog) adminInvitesDialog.hidden = true;
});
refreshInvitesButton.addEventListener("click", () => {
  void loadDoctorInvites().catch((error) => {
    console.error("Could not refresh doctor invitations:", error);
    inviteRecords.replaceChildren();
    adminInvitesError.textContent =
      error instanceof Error ? error.message : "Could not refresh doctor invitations.";
  });
});

signOutButton.addEventListener("click", async () => {
  stopListeners();
  currentUser = null;
  doctorRecord = null;
  currentConversationId = null;
  currentConversationData = null;
  conversations = [];
  messagesContainer.replaceChildren();
  conversationList.replaceChildren();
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
  if (!text || !currentUser || !currentConversationId || messageSending) return;
  messageSending = true;
  sendButton.disabled = true;
  try {
    const now = new Date().toISOString();
    const { error: conversationError } = await supabase
      .from("conversations")
      .update({ last_message: text, updated_at: now })
      .eq("id", currentConversationId);
    if (conversationError) throw conversationError;
    const { error } = await supabase.from("messages").insert({
      conversation_id: currentConversationId,
      sender: "doctor",
      sender_id: currentUser.id,
      receiver_id: currentConversationData.userId,
      text,
    });
    if (error) throw error;
    messageInput.value = "";
  } catch (error) {
    console.error("Doctor message could not be sent:", error);
    showToast(error instanceof Error ? error.message : "Message could not be sent.");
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
      inviteDoctorButton.hidden = true;
      manageInvitesButton.hidden = true;
      doctorApp.hidden = true;
      authGate.hidden = false;
      return;
    }
    setTimeout(() => {
      void finishDoctorSignIn(session.user).catch(showAuthError);
    }, 0);
  });
}
