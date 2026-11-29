import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";

import {
  ref,
  onValue,
  set,
  onDisconnect,
  get
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";


const usersList = document.getElementById("usersList");
const searchInput = document.getElementById("searchInput");
const clearSearch = document.getElementById("clearSearch");
const usersCount = document.getElementById("usersCount");
const logoutBtn = document.getElementById("logoutBtn");
const headerAvatar = document.getElementById("headerAvatar");
const profileBtn = document.getElementById("profileBtn");
const newChatBtn = document.getElementById("newChatBtn");


let currentUser = null;

let usersCache = {};
let presenceCache = {};
let userChatsCache = {};

let presenceListeners = {};
let activeFilter = "all";


const avatarClasses = [
  "avatar-1",
  "avatar-2",
  "avatar-3",
  "avatar-4",
  "avatar-5",
  "avatar-6"
];


// Helpers

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return map[char];
  });
}


function hashCode(text) {
  let hash = 0;

  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash |= 0;
  }

  return hash;
}


function getAvatarClass(user) {
  const number = Math.abs(
    Number(user.avatar) || hashCode(user.uid || "")
  );

  return avatarClasses[number % avatarClasses.length];
}


function getInitial(user) {
  const name =
    user.displayName ||
    user.name ||
    user.username ||
    user.email ||
    "?";

  return String(name).trim().charAt(0).toUpperCase();
}


function getDisplayName(user) {
  return user.displayName ||
    user.name ||
    user.username ||
    "کاربر";
}


function formatChatTime(timestamp) {
  if (!timestamp) return "";

  const date = new Date(timestamp);
  const now = new Date();

  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString("fa-IR", {
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  return date.toLocaleDateString("fa-IR", {
    month: "short",
    day: "numeric"
  });
}


// Presence

async function setupPresence(uid) {
  const presenceRef = ref(db, "presence/" + uid);

  try {
    await onDisconnect(presenceRef).set({
      state: "offline",
      lastChanged: Date.now()
    });

    await set(presenceRef, {
      state: "online",
      lastChanged: Date.now()
    });

  } catch (error) {
    console.error("Presence error:", error);
  }
}


function listenToUserPresence(uid) {
  if (!uid || presenceListeners[uid]) return;

  presenceListeners[uid] = onValue(
    ref(db, "presence/" + uid),

    snapshot => {
      presenceCache[uid] = snapshot.val() || {
        state: "offline"
      };

      renderUsers();
    },

    error => {
      console.error("Presence error:", uid, error);

      presenceCache[uid] = {
        state: "offline"
      };

      renderUsers();
    }
  );
}


// Users

function listenUsers() {
  onValue(
    ref(db, "users"),

    snapshot => {
      usersCache = snapshot.val() || {};

      Object.values(usersCache).forEach(user => {
        if (!user || !user.uid) return;

        if (user.uid !== currentUser.uid) {
          listenToUserPresence(user.uid);
        }
      });

      renderUsers();
    },

    error => {
      console.error("Users error:", error);

      usersList.innerHTML = `
        <div class="error-state">
          <p>دریافت کاربران با مشکل مواجه شد.</p>
          <p>اتصال اینترنت و قوانین Firebase را بررسی کنید.</p>
        </div>
      `;
    }
  );
}


// User chats

function listenUserChats() {
  onValue(
    ref(db, "userChats/" + currentUser.uid),

    snapshot => {
      userChatsCache = snapshot.val() || {};

      renderUsers();
    },

    error => {
      console.error("User chats error:", error);

      userChatsCache = {};

      renderUsers();
    }
  );
}


// Render users and conversations

function renderUsers() {
  if (!currentUser) return;

  const search = searchInput.value
    .trim()
    .toLowerCase();

  const allUsers = Object.values(usersCache)
    .filter(user => {
      return user &&
        user.uid &&
        user.uid !== currentUser.uid;
    });


  const conversations = Object.entries(userChatsCache)
    .map(([chatId, chat]) => {

      const user = usersCache[chat?.otherUid];

      if (!user) return null;

      const presence = presenceCache[user.uid];

      return {
        ...user,
        chatId,
        lastMessage: chat.lastMessage || "",
        lastMessageTime: chat.lastMessageTime || 0,
        unreadCount: Number(chat.unreadCount || 0),
        online: presence?.state === "online",
        isConversation: true
      };

    })
    .filter(Boolean);


  conversations.sort((a, b) => {
    return b.lastMessageTime - a.lastMessageTime;
  });


  const conversationUids = new Set(
    conversations.map(user => user.uid)
  );


  const otherUsers = allUsers
    .filter(user => !conversationUids.has(user.uid))
    .map(user => ({
      ...user,
      online: presenceCache[user.uid]?.state === "online",
      isConversation: false,
      unreadCount: 0
    }));


  otherUsers.sort((a, b) => {
    return Number(b.online) - Number(a.online);
  });


  let users = [
    ...conversations,
    ...otherUsers
  ];


  users = users.filter(user => {

    const name = getDisplayName(user).toLowerCase();

    const username = String(
      user.username || ""
    ).toLowerCase();

    const email = String(
      user.email || ""
    ).toLowerCase();

    const matchesSearch =
      name.includes(search) ||
      username.includes(search) ||
      email.includes(search);

    if (!matchesSearch) return false;

    if (activeFilter === "online") {
      return user.online;
    }

    if (activeFilter === "offline") {
      return !user.online;
    }

    return true;
  });


  usersCount.textContent =
    users.length.toLocaleString("fa-IR") + " نفر";


  if (!users.length) {
    usersList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⌕</div>
        <p>کاربری پیدا نشد.</p>
      </div>
    `;

    return;
  }


  usersList.innerHTML = users.map(user => {

    const name = escapeHTML(getDisplayName(user));

    const initial = escapeHTML(getInitial(user));

    const avatarClass = getAvatarClass(user);

    const username = user.username
      ? "@" + escapeHTML(
          String(user.username).replace(/^@/, "")
        )
      : "";

    let preview = user.isConversation
      ? escapeHTML(user.lastMessage || "گفتگو را شروع کنید")
      : escapeHTML(user.bio || "برای شروع گفتگو انتخاب کنید");


    return `
      <div class="user-item"
           data-uid="${escapeHTML(user.uid)}">

        <div class="user-avatar ${avatarClass}">
          ${initial}

          <span class="status-dot ${
            user.online ? "online" : "offline"
          }"></span>
        </div>

        <div class="user-info">

          <div class="user-name-row">
            <span class="user-name">${name}</span>
          </div>

          ${
            username
              ? `<span class="username">${username}</span>`
              : ""
          }

          <div class="last-message">
            ${preview}
          </div>

        </div>

        <div class="user-meta">

          ${
            user.isConversation
              ? `
                <span class="chat-time">
                  ${formatChatTime(user.lastMessageTime)}
                </span>

                ${
                  user.unreadCount > 0
                    ? `
                      <span class="unread-badge">
                        ${
                          user.unreadCount > 99
                            ? "99+"
                            : user.unreadCount.toLocaleString("fa-IR")
                        }
                      </span>
                    `
                    : ""
                }
              `
              : user.online
                ? `<span class="online-label">آنلاین</span>`
                : `<span class="offline-label">آفلاین</span>`
          }

        </div>

      </div>
    `;

  }).join("");


  usersList.querySelectorAll(".user-item").forEach(item => {

    item.addEventListener("click", () => {

      const uid = item.dataset.uid;

      if (!uid) return;

      window.location.href =
        "./conversation.html?uid=" +
        encodeURIComponent(uid);

    });

  });

}


// My profile

async function loadMyProfile(uid) {
  try {
    const snapshot = await get(
      ref(db, "users/" + uid)
    );

    const profile = snapshot.val() || {};

    headerAvatar.textContent = getInitial(profile);

    headerAvatar.className =
      "header-avatar " + getAvatarClass(profile);

  } catch (error) {
    console.error("Profile error:", error);
  }
}


// Search

searchInput.addEventListener("input", () => {

  clearSearch.style.display =
    searchInput.value ? "block" : "none";

  renderUsers();

});


clearSearch.addEventListener("click", () => {

  searchInput.value = "";

  clearSearch.style.display = "none";

  renderUsers();

});


// Filters

document.querySelectorAll(".filter-tab").forEach(button => {

  button.addEventListener("click", () => {

    document.querySelectorAll(".filter-tab").forEach(tab => {
      tab.classList.remove("active");
    });

    button.classList.add("active");

    activeFilter = button.dataset.filter || "all";

    renderUsers();

  });

});


// Navigation

profileBtn.addEventListener("click", () => {
  window.location.href = "./profile.html";
});


newChatBtn.addEventListener("click", () => {

  searchInput.focus();

  searchInput.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });

});


// Logout

logoutBtn.addEventListener("click", async () => {

  if (!currentUser) return;

  const confirmed = confirm(
    "از حساب کاربری خارج می‌شوید؟"
  );

  if (!confirmed) return;

  logoutBtn.disabled = true;

  try {

    await set(
      ref(db, "presence/" + currentUser.uid),
      {
        state: "offline",
        lastChanged: Date.now()
      }
    );

    await signOut(auth);

    window.location.replace("./index.html");

  } catch (error) {

    console.error("Logout error:", error);

    alert("خروج از حساب انجام نشد.");

    logoutBtn.disabled = false;

  }

});


// Start

onAuthStateChanged(auth, async user => {

  if (!user) {
    window.location.replace("./index.html");
    return;
  }

  currentUser = user;

  await setupPresence(user.uid);

  await loadMyProfile(user.uid);

  listenUsers();

  listenUserChats();

});
