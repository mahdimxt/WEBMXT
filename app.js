// ========================================
// MAHDI CHAT PRO - FINAL STABLE VERSION
// ========================================

// ========================================
// FIREBASE CONFIG
// ========================================

// تنظیمات Firebase قبلی خودت را اینجا قرار بده.
// مقادیر فعلی پروژه‌ات را تغییر نده.

const firebaseConfig = {
  apiKey: "AIzaSyCJN6zuRZ1_m1TLxfoHoOr7Bk1DJgow6co",
  authDomain: "chat-2a9ab.firebaseapp.com",
  databaseURL: "https://chat-2a9ab-default-rtdb.europe-west1.firebasedatabase.app/",
  projectId: "chat-2a9ab",
  storageBucket: "chat-2a9ab.firebasestorage.app",
  messagingSenderId: "396770865289",
  appId: "1:396770865289:web:4fccad09ebad019c381658"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db = firebase.database();


// ========================================
// STATE
// ========================================

let currentUser = null;
let username = "";
let currentChat = null;
let currentChatType = null;
let currentChatPath = "";

let replyData = null;

let activeMessagesRef = null;
let messagesListener = null;

let activeTypingRef = null;
let typingListener = null;

let activePinRef = null;
let pinListener = null;

let typingTimeout = null;

let recording = false;
let mediaRecorder = null;
let audioChunks = [];

let currentTab = "chats";

let allMessages = {};
let allUsers = {};
let allGroups = {};

let notificationEnabled = false;


// ========================================
// ELEMENTS
// ========================================

const $ = id => document.getElementById(id);

const loginScreen = $("loginScreen");
const appScreen = $("appScreen");

const loginBtn = $("loginBtn");
const usernameInput = $("usernameInput");
const loginError = $("loginError");

const chatList = $("chatList");
const messages = $("messages");
const messageInput = $("messageInput");
const sendBtn = $("sendBtn");

const chatWelcome = $("chatWelcome");
const chatContent = $("chatContent");
const chatPanel = $("chatPanel");
const sidebar = $("sidebar");

const chatTitle = $("chatTitle");
const chatStatus = $("chatStatus");
const onlineCount = $("onlineCount");

const profileModal = $("profileModal");
const groupModal = $("groupModal");
const settingsModal = $("settingsModal");

const toastBox = $("toast");


// ========================================
// UTILITIES
// ========================================

function toast(text) {
  if (!toastBox) {
    alert(text);
    return;
  }

  toastBox.textContent = text;
  toastBox.style.display = "block";

  clearTimeout(toast.timeout);

  toast.timeout = setTimeout(() => {
    toastBox.style.display = "none";
  }, 2500);
}

function timeString(time) {
  if (!time) return "";

  return new Date(time).toLocaleTimeString("fa-IR", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function makeId() {
  return db.ref().push().key;
}

function escapeHTML(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}


// ========================================
// LOGIN
// ========================================

if (loginBtn) {
  loginBtn.onclick = async function() {

    const name = usernameInput.value.trim();

    if (name.length < 2) {
      loginError.textContent = "نام باید حداقل ۲ حرف باشد";
      return;
    }

    loginError.textContent = "";

    loginBtn.disabled = true;
    loginBtn.textContent = "در حال ورود...";

    try {

      let user = auth.currentUser;

      if (!user) {
        const result = await auth.signInAnonymously();
        user = result.user;
      }

      currentUser = user;
      username = name;

      const userRef = db.ref("users/" + user.uid);

      const oldData = (await userRef.once("value")).val() || {};

      await userRef.update({
        uid: user.uid,
        name: name,
        bio: oldData.bio || "",
        online: true,
        lastSeen: Date.now()
      });

      loginScreen.classList.add("hidden");
      appScreen.classList.remove("hidden");

      initializeApp();

    } catch (error) {

      loginError.textContent = "خطا: " + error.message;

    }

    loginBtn.disabled = false;
    loginBtn.textContent = "ورود به چت";

  };
}


// ========================================
// INITIALIZE
// ========================================

function initializeApp() {

  setupPresence();

  loadUsers();

  loadChats();

  setupTabs();

  setupEvents();

  openPublicChat();

}


// ========================================
// PRESENCE
// ========================================

function setupPresence() {

  const userRef = db.ref("users/" + currentUser.uid);

  userRef.onDisconnect().update({
    online: false,
    lastSeen: Date.now()
  });

  userRef.update({
    online: true,
    lastSeen: Date.now()
  });

}


// ========================================
// USERS
// ========================================

function loadUsers() {

  db.ref("users").on("value", snapshot => {

    allUsers = snapshot.val() || {};

    let online = 0;

    Object.values(allUsers).forEach(user => {
      if (user && user.online) online++;
    });

    if (onlineCount) {
      onlineCount.textContent = online + " آنلاین";
    }

    updateChatStatus();

    renderList();

  });

}


// ========================================
// GROUPS
// ========================================

function loadChats() {

  db.ref("groups").on("value", snapshot => {

    allGroups = snapshot.val() || {};

    renderList();

  });

}


// ========================================
// TABS
// ========================================

function setupTabs() {

  document.querySelectorAll(".tab").forEach(tab => {

    tab.onclick = () => {

      document.querySelectorAll(".tab").forEach(t => {
        t.classList.remove("active");
      });

      tab.classList.add("active");

      currentTab = tab.dataset.tab;

      renderList();

    };

  });

}


// ========================================
// CHAT LIST
// ========================================

function renderList() {

  if (!chatList || !currentUser) return;

  chatList.innerHTML = "";

  if (currentTab === "users") {

    Object.entries(allUsers).forEach(([uid, user]) => {

      if (uid === currentUser.uid || !user) return;

      createListItem(
        user.name || "کاربر",
        user.online ? "آنلاین" : "آفلاین",
        user.online ? "🟢" : "⚪",
        () => openPrivateChat(uid, user.name)
      );

    });

  }

  else if (currentTab === "groups") {

    Object.entries(allGroups).forEach(([id, group]) => {

      if (!group) return;

      createListItem(
        group.name || "گروه",
        "گروه",
        "👥",
        () => openGroupChat(id, group.name)
      );

    });

  }

  else {

    createListItem(
      "چت عمومی",
      "گفتگوی همه کاربران",
      "🌐",
      openPublicChat
    );

    Object.entries(allUsers).forEach(([uid, user]) => {

      if (uid === currentUser.uid || !user) return;

      createListItem(
        user.name || "کاربر",
        user.online ? "آنلاین" : "آفلاین",
        "👤",
        () => openPrivateChat(uid, user.name)
      );

    });

    Object.entries(allGroups).forEach(([id, group]) => {

      if (!group) return;

      createListItem(
        group.name || "گروه",
        "گروه",
        "👥",
        () => openGroupChat(id, group.name)
      );

    });

  }

  applySearch();

}


function createListItem(name, subtitle, icon, callback) {

  const div = document.createElement("div");

  div.className = "chat-item";

  div.innerHTML = `
    <div class="chat-item-avatar">${icon}</div>

    <div class="chat-item-info">
      <strong>${escapeHTML(name)}</strong>
      <small>${escapeHTML(subtitle)}</small>
    </div>
  `;

  div.onclick = callback;

  chatList.appendChild(div);

}


// ========================================
// OPEN PUBLIC CHAT
// ========================================

function openPublicChat() {

  currentChat = "public";
  currentChatType = "public";

  openChat(
    "چت عمومی",
    "🌐",
    "messages/public"
  );

}


// ========================================
// PRIVATE CHAT
// ========================================

function createPrivateChatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}


function openPrivateChat(uid, name) {

  if (!currentUser || uid === currentUser.uid) return;

  const chatId = createPrivateChatId(
    currentUser.uid,
    uid
  );

  currentChat = chatId;
  currentChatType = "private";

  openChat(
    name || "چت خصوصی",
    "👤",
    "privateChats/" + chatId
  );

}


// ========================================
// GROUP CHAT
// ========================================

function openGroupChat(id, name) {

  currentChat = id;
  currentChatType = "group";

  openChat(
    name || "گروه",
    "👥",
    "groups/" + id + "/messages"
  );

}


// ========================================
// OPEN CHAT ENGINE
// ========================================

function openChat(title, avatar, path) {

  closeCurrentChat();

  chatTitle.textContent = title;

  $("chatAvatar").textContent = avatar;

  chatWelcome.classList.add("hidden");
  chatContent.classList.remove("hidden");

  chatPanel.classList.add("mobile-chat-open");
  sidebar.classList.add("mobile-hidden");

  messages.innerHTML = "";

  allMessages = {};

  currentChatPath = path;

  const ref = db.ref(path);

  activeMessagesRef = ref;

  messagesListener = function(snapshot) {

    if (activeMessagesRef !== ref) return;

    allMessages = snapshot.val() || {};

    renderMessages();

  };

  ref.on("value", messagesListener);

  setupTypingListener();

  setupPinListener();

  updateChatStatus();

}


// ========================================
// CHAT STATUS
// ========================================

function updateChatStatus() {

  if (!chatStatus) return;

  if (currentChatType === "public") {
    chatStatus.textContent = "گفتگوی عمومی";
  }

  else if (currentChatType === "group") {
    chatStatus.textContent = "گروه";
  }

  else if (currentChatType === "private") {

    const otherUser = Object.values(allUsers).find(user => {
      return user &&
        user.uid !== currentUser.uid &&
        user.name === chatTitle.textContent;
    });

    chatStatus.textContent =
      otherUser && otherUser.online ? "آنلاین" : "گفتگوی خصوصی";

  }

}


// ========================================
// CLOSE CHAT
// ========================================

function closeCurrentChat() {

  if (activeMessagesRef && messagesListener) {
    activeMessagesRef.off("value", messagesListener);
  }

  if (activeTypingRef && typingListener) {
    activeTypingRef.off("value", typingListener);
  }

  if (activePinRef && pinListener) {
    activePinRef.off("value", pinListener);
  }

  activeMessagesRef = null;
  messagesListener = null;

  activeTypingRef = null;
  typingListener = null;

  activePinRef = null;
  pinListener = null;

  clearTimeout(typingTimeout);

  if (currentChat && currentUser) {
    db.ref("typing/" + currentChat)
      .child(currentUser.uid)
      .remove();
  }

  currentChatPath = "";

}


// ========================================
// SEND MESSAGE
// ========================================

function sendMessage() {

  const text = messageInput.value.trim();

  if (!text) return;

  if (!currentChatPath || !currentUser) return;

  const message = {

    uid: currentUser.uid,
    name: username,
    text: text,
    time: Date.now(),
    type: "text",
    reply: replyData || null,
    reactions: {}

  };

  db.ref(currentChatPath)
    .push(message)

    .then(() => {

      messageInput.value = "";

      replyData = null;

      $("replyBox").classList.add("hidden");

    })

    .catch(error => toast(error.message));

}


if (sendBtn) {
  sendBtn.onclick = sendMessage;
}


if (messageInput) {

  messageInput.addEventListener("keydown", event => {

    if (event.key === "Enter") {
      sendMessage();
    }

  });

}


// ========================================
// RENDER MESSAGES
// ========================================

function renderMessages() {

  if (!messages) return;

  messages.innerHTML = "";

  const searchInput = $("searchInput");

  const query = searchInput
    ? searchInput.value.trim().toLowerCase()
    : "";

  const list = Object.entries(allMessages)

    .filter(([key, value]) => {
      return value && value.text !== undefined;
    })

    .filter(([key, value]) => {
      return !query ||
        String(value.text).toLowerCase().includes(query) ||
        String(value.name).toLowerCase().includes(query);
    })

    .sort((a, b) => {
      return (a[1].time || 0) - (b[1].time || 0);
    });


  list.forEach(([key, msg]) => {

    const div = document.createElement("div");

    div.className =
      "message " +
      (msg.uid === currentUser.uid ? "mine" : "other");


    const reply = msg.reply

      ? `<div class="reply-preview">
          ↩ ${escapeHTML(msg.reply.name)}:
          ${escapeHTML(msg.reply.text)}
        </div>`

      : "";


    const reactions = msg.reactions || {};

    let reactionHTML = "";

    if (reactions.heart) {
      reactionHTML = `
        <div class="reactions">
          <span class="reaction">
            ❤️ ${reactions.heart}
          </span>
        </div>
      `;
    }


    div.innerHTML = `

      <div class="message-name">
        ${escapeHTML(msg.name)}
      </div>

      ${reply}

      <div class="message-text">
        ${escapeHTML(msg.text)}
      </div>

      <div class="message-time">
        ${timeString(msg.time)}
        ${msg.edited ? " · ویرایش‌شده" : ""}
      </div>

      ${reactionHTML}

      <div class="message-actions">

        <button data-action="reply">↩️</button>

        <button data-action="react">❤️</button>

        <button data-action="copy">📋</button>

        <button data-action="pin">📌</button>

        ${
          msg.uid === currentUser.uid
          ? `
            <button data-action="edit">✏️</button>
            <button data-action="delete">🗑️</button>
          `
          : ""
        }

      </div>

    `;


    div.querySelectorAll("[data-action]")
      .forEach(button => {

        button.onclick = () => {

          const action = button.dataset.action;

          if (action === "reply") replyMessage(msg);

          if (action === "react") reactMessage(key);

          if (action === "copy") copyMessage(msg.text);

          if (action === "pin") pinMessage(msg);

          if (action === "edit") editMessage(key, msg);

          if (action === "delete") deleteMessage(key);

        };

      });


    messages.appendChild(div);

  });

  messages.scrollTop = messages.scrollHeight;

}

// ========================================
// REPLY
// ========================================

function replyMessage(msg) {

  replyData = {
    name: msg.name,
    text: msg.text
  };

  $("replyText").textContent =
    "پاسخ به " + msg.name + ": " + msg.text;

  $("replyBox").classList.remove("hidden");

  messageInput.focus();

}


if ($("cancelReply")) {

  $("cancelReply").onclick = () => {

    replyData = null;

    $("replyBox").classList.add("hidden");

  };

}


// ========================================
// REACTIONS
// ========================================

function reactMessage(key) {

  const ref = db.ref(
    currentChatPath + "/" + key + "/reactions/heart"
  );

  ref.transaction(value => (value || 0) + 1);

}


// ========================================
// COPY
// ========================================

function copyMessage(text) {

  if (!navigator.clipboard) {
    toast("کپی در این مرورگر پشتیبانی نمی‌شود");
    return;
  }

  navigator.clipboard.writeText(text)

    .then(() => toast("کپی شد"))

    .catch(() => toast("کپی ناموفق"));

}


// ========================================
// PIN
// ========================================

function pinMessage(msg) {

  db.ref("pins/" + currentChat)

    .set({
      text: msg.text,
      name: msg.name,
      uid: msg.uid
    })

    .then(() => toast("پیام پین شد"))

    .catch(error => toast(error.message));

}


function setupPinListener() {

  if (!currentChat) return;

  const ref = db.ref("pins/" + currentChat);

  activePinRef = ref;

  pinListener = snapshot => {

    const data = snapshot.val();

    const box = $("pinnedMessage");
    const text = $("pinnedText");

    if (!data || !data.text) {
      box.classList.add("hidden");
      return;
    }

    text.textContent = data.text;

    box.classList.remove("hidden");

  };

  ref.on("value", pinListener);

}


// ========================================
// EDIT
// ========================================

function editMessage(key, msg) {

  if (msg.uid !== currentUser.uid) return;

  const newText = prompt("متن جدید:", msg.text);

  if (newText === null || !newText.trim()) return;

  db.ref(currentChatPath + "/" + key)

    .update({
      text: newText.trim(),
      edited: true
    })

    .catch(error => toast(error.message));

}


// ========================================
// DELETE
// ========================================

function deleteMessage(key) {

  const msg = allMessages[key];

  if (!msg || msg.uid !== currentUser.uid) {
    toast("فقط پیام خودت را می‌توانی حذف کنی");
    return;
  }

  if (!confirm("پیام حذف شود؟")) return;

  db.ref(currentChatPath + "/" + key)

    .remove()

    .catch(error => toast(error.message));

}


// ========================================
// TYPING
// ========================================

function setupTypingListener() {

  if (!currentChat) return;

  const ref = db.ref("typing/" + currentChat);

  activeTypingRef = ref;

  typingListener = snapshot => {

    const data = snapshot.val() || {};

    const typingUsers = Object.entries(data)
      .filter(([uid]) => uid !== currentUser.uid);

    const indicator = $("typingIndicator");

    if (typingUsers.length > 0) {
      indicator.classList.remove("hidden");
    } else {
      indicator.classList.add("hidden");
    }

  };

  ref.on("value", typingListener);

}


if (messageInput) {

  messageInput.addEventListener("input", () => {

    if (!currentChatPath || !currentUser) return;

    db.ref("typing/" + currentChat)
      .child(currentUser.uid)
      .set(username);

    clearTimeout(typingTimeout);

    typingTimeout = setTimeout(() => {

      db.ref("typing/" + currentChat)
        .child(currentUser.uid)
        .remove();

    }, 1500);

  });

}


// ========================================
// GROUP CREATION
// ========================================

if ($("newGroupBtn")) {

  $("newGroupBtn").onclick = () => {
    groupModal.classList.remove("hidden");
  };

}


if ($("createGroupBtn")) {

  $("createGroupBtn").onclick = async () => {

    const name = $("groupNameInput").value.trim();

    if (!name) {
      toast("نام گروه را وارد کنید");
      return;
    }

    const groupId = makeId();

    try {

      await db.ref("groups/" + groupId).set({

        name: name,
        owner: currentUser.uid,
        createdAt: Date.now(),

        members: {
          [currentUser.uid]: true
        },

        messages: {}

      });

      groupModal.classList.add("hidden");

      $("groupNameInput").value = "";

      toast("گروه ساخته شد");

      openGroupChat(groupId, name);

    } catch (error) {

      toast(error.message);

    }

  };

}


// ========================================
// PROFILE
// ========================================

if ($("profileBtn")) {

  $("profileBtn").onclick = async () => {

    try {

      const snapshot = await db.ref(
        "users/" + currentUser.uid
      ).once("value");

      const data = snapshot.val() || {};

      $("profileName").value = data.name || username;

      $("profileBio").value = data.bio || "";

      profileModal.classList.remove("hidden");

    } catch (error) {

      toast(error.message);

    }

  };

}


if ($("saveProfileBtn")) {

  $("saveProfileBtn").onclick = async () => {

    const name = $("profileName").value.trim();

    const bio = $("profileBio").value.trim();

    if (name.length < 2) {
      toast("نام باید حداقل ۲ حرف باشد");
      return;
    }

    try {

      username = name;

      await db.ref("users/" + currentUser.uid).update({

        name: name,
        bio: bio

      });

      profileModal.classList.add("hidden");

      toast("پروفایل ذخیره شد");

    } catch (error) {

      toast(error.message);

    }

  };

}


// ========================================
// LOGOUT
// ========================================

if ($("logoutBtn")) {

  $("logoutBtn").onclick = async () => {

    if (!confirm("از حساب خارج می‌شوی؟")) return;

    try {

      closeCurrentChat();

      await db.ref("users/" + currentUser.uid).update({

        online: false,
        lastSeen: Date.now()

      });

      await auth.signOut();

      location.reload();

    } catch (error) {

      toast(error.message);

    }

  };

}


// ========================================
// FILE BUTTON
// ========================================

if ($("fileBtn")) {

  $("fileBtn").onclick = () => {
    toast("برای ارسال آنلاین فایل، Firebase Storage لازم است");
  };

}


// ========================================
// VOICE RECORDING
// ========================================

if ($("voiceBtn")) {

  $("voiceBtn").onclick = async () => {

    if (recording) {

      mediaRecorder.stop();

      recording = false;

      $("voiceBtn").textContent = "🎤";

      toast("ضبط متوقف شد");

      return;

    }

    try {

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true
      });

      audioChunks = [];

      mediaRecorder = new MediaRecorder(stream);

      mediaRecorder.ondataavailable = event => {
        audioChunks.push(event.data);
      };

      mediaRecorder.onstop = () => {

        const blob = new Blob(audioChunks, {
          type: mediaRecorder.mimeType || "audio/webm"
        });

        const url = URL.createObjectURL(blob);

        const audio = new Audio(url);

        audio.controls = true;

        toast("ویس ضبط شد؛ ارسال آنلاین فعال نیست");

        stream.getTracks().forEach(track => track.stop());

      };

      mediaRecorder.start();

      recording = true;

      $("voiceBtn").textContent = "⏹️";

      toast("در حال ضبط...");

    } catch (error) {

      toast("دسترسی میکروفون ممکن نیست");

    }

  };

}


// ========================================
// EMOJI
// ========================================

if ($("emojiBtn") && $("emojiPanel")) {

  $("emojiBtn").onclick = () => {

    $("emojiPanel").classList.toggle("hidden");

  };

  $("emojiPanel").querySelectorAll("span")
    .forEach(emoji => {

      emoji.onclick = () => {

        messageInput.value += emoji.textContent;

        $("emojiPanel").classList.add("hidden");

        messageInput.focus();

      };

    });

}


// ========================================
// SEARCH
// ========================================

function applySearch() {

  const input = $("searchInput");

  if (!input) return;

  const query = input.value.trim().toLowerCase();

  document.querySelectorAll(".chat-item").forEach(item => {

    item.style.display =
      item.textContent.toLowerCase().includes(query)
      ? "flex"
      : "none";

  });

}


if ($("searchInput")) {

  $("searchInput").addEventListener("input", () => {

    applySearch();

    renderMessages();

  });

}


// ========================================
// MODAL CLOSE
// ========================================

document.querySelectorAll("[data-close]").forEach(button => {

  button.onclick = () => {

    const id = button.dataset.close;

    const modal = $(id);

    if (modal) {
      modal.classList.add("hidden");
    }

  };

});


// ========================================
// SETTINGS
// ========================================

if ($("chatMenuBtn")) {

  $("chatMenuBtn").onclick = () => {

    settingsModal.classList.remove("hidden");

  };

}


// ========================================
// THEME
// ========================================

if ($("themeBtn")) {

  $("themeBtn").onclick = () => {

    document.body.classList.toggle("light");

    const light = document.body.classList.contains("light");

    localStorage.setItem("mahdiChatTheme", light ? "light" : "dark");

    toast(light ? "حالت روشن فعال شد" : "حالت تاریک فعال شد");

  };

}


// بارگذاری تم ذخیره‌شده

if (localStorage.getItem("mahdiChatTheme") === "light") {
  document.body.classList.add("light");
}


// ========================================
// NOTIFICATIONS
// ========================================

if ($("notificationBtn")) {

  $("notificationBtn").onclick = async () => {

    if (!("Notification" in window)) {
      toast("اعلان در این مرورگر پشتیبانی نمی‌شود");
      return;
    }

    try {

      const permission = await Notification.requestPermission();

      if (permission === "granted") {

        notificationEnabled = true;

        toast("اجازه اعلان فعال شد");

      } else {

        toast("اجازه اعلان داده نشد");

      }

    } catch (error) {

      toast("فعال‌سازی اعلان ناموفق بود");

    }

  };

}


// ========================================
// BACK BUTTON
// ========================================

if ($("backBtn")) {

  $("backBtn").onclick = () => {

    closeCurrentChat();

    messages.innerHTML = "";

    currentChat = null;
    currentChatType = null;

    allMessages = {};

    replyData = null;

    $("replyBox").classList.add("hidden");

    $("pinnedMessage").classList.add("hidden");

    $("typingIndicator").classList.add("hidden");

    chatContent.classList.add("hidden");

    chatWelcome.classList.remove("hidden");

    chatPanel.classList.remove("mobile-chat-open");

    sidebar.classList.remove("mobile-hidden");

  };

}


// ========================================
// GENERAL EVENTS
// ========================================

function setupEvents() {

  // بستن پنجره تنظیمات با کلیک بیرون آن

  [profileModal, groupModal, settingsModal].forEach(modal => {

    if (!modal) return;

    modal.addEventListener("click", event => {

      if (event.target === modal) {
        modal.classList.add("hidden");
      }

    });

  });

  // جلوگیری از ارسال فرم ناخواسته

  document.querySelectorAll("form").forEach(form => {

    form.addEventListener("submit", event => {
      event.preventDefault();
    });

  });

}


// ========================================
// END
// ========================================

console.log("Mahdi Chat Pro loaded successfully");
