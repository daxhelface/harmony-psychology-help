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

authHint.textContent =
  "Create an account with your verified email and country. An administrator must approve your application before you can access patient chats.";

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
