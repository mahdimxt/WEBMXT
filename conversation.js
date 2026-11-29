import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";

import {
  ref,
  get,
  set,
  push,
  update,
  onValue,
  onDisconnect,
  runTransaction,
  increment
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";


// =====================================
// DOM ELEMENTS
// =====================================

const messagesContainer = document.getElementById("messages");
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");

const personName = document.getElementById("personName");
const personStatus = document.getElementById("personStatus");
const personAvatar = document.getElementById("personAvatar");
const onlineDot = document.getElementById("onlineDot");

const backBtn = document.getElementById("backBtn");
const moreBtn = document.getElementById("moreBtn");

const chatContent = document.querySelector(".chat-content");
const composer = document.querySelector(".composer");

const emojiBtn = document.getElementById("emojiBtn");
const attachmentBtn = document.getElementById("attachmentBtn");


// =====================================
// URL PARAMETERS
// =====================================

const params = new URLSearchParams(window.location.search);
const otherUid = params.get("uid");


// =====================================
// STATE
// =====================================

let currentUser = null;
let personData = {};
let chatId = null;

let messagesCache = {};
let receiptsCache = {};
let deletedForCache = {};

let replyDraft = null;

let messagesLoaded = false;
let listenersStarted = false;

let userChatsUpdateWarningShown = false;

let messageListener = null;
let presenceListener = null;

const avatarClasses = [
  "avatar-1",
  "avatar-2",
  "avatar-3",
  "avatar-4",
  "avatar-5",
  "avatar-6"
];


// =====================================
// HELPERS
// =====================================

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


function getChatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}


function getAvatarClass(user) {
  let hash = 0;

  const value = String(user.avatar || user.uid || "");

  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) - hash) + value.charCodeAt(i);
    hash |= 0;
  }

  return avatarClasses[Math.abs(hash) % avatarClasses.length];
}


function getDisplayName(user) {
  return user.displayName ||
    user.name ||
    user.username ||
    "کاربر";
}


function getInitial(user) {
  return getDisplayName(user).trim().charAt(0) || "?";
}


function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString("fa-IR", {
    hour: "2-digit",
    minute: "2-digit"
  });
}


function showError(message) {
  messagesContainer.innerHTML = `
    <div class="loading-messages">
      ${escapeHTML(message)}
    </div>
  `;
}


// =====================================
// PRESENCE
// =====================================

async function setupPresence(uid) {
  const presenceRef = ref(db, "presence/" + uid);

  await onDisconnect(presenceRef).set({
    state: "offline",
    lastChanged: Date.now()
  });

  await set(presenceRef, {
    state: "online",
    lastChanged: Date.now()
  });
}


function listenPersonPresence() {
  presenceListener = onValue(
    ref(db, "presence/" + otherUid),

    snapshot => {
      const presence = snapshot.val();

      if (presence?.state === "online") {
        personStatus.textContent = "آنلاین";
        onlineDot.classList.add("visible");
      } else {
        onlineDot.classList.remove("visible");

        if (presence?.lastChanged) {
          const date = new Date(presence.lastChanged);

          personStatus.textContent =
            "آخرین بازدید: " +
            date.toLocaleTimeString("fa-IR", {
              hour: "2-digit",
              minute: "2-digit"
            });
        } else {
          personStatus.textContent = "آفلاین";
        }
      }
    },

    error => {
      console.error("Presence error:", error);
      personStatus.textContent = "وضعیت نامشخص";
    }
  );
}


// =====================================
// LOAD PERSON
// =====================================

async function loadPerson() {
  const snapshot = await get(
    ref(db, "users/" + otherUid)
  );

  if (!snapshot.exists()) {
    throw new Error("این کاربر پیدا نشد.");
  }

  personData = snapshot.val();

  personName.textContent = getDisplayName(personData);

  personAvatar.textContent = getInitial(personData);

  personAvatar.className =
    "profile-avatar " + getAvatarClass(personData);

  personAvatar.appendChild(onlineDot);
}


// =====================================
// INITIALIZE CHAT
// =====================================

async function initializeChat() {
  chatId = getChatId(currentUser.uid, otherUid);

  const chatRef = ref(db, "chats/" + chatId);

  const snapshot = await get(chatRef);

  if (snapshot.exists()) {
    const chat = snapshot.val();

    if (
      !chat.members ||
      chat.members[currentUser.uid] !== true ||
      chat.members[otherUid] !== true
    ) {
      throw new Error("دسترسی به این گفتگو امکان‌پذیر نیست.");
    }

    return;
  }

  const membersRef = ref(
    db,
    `chats/${chatId}/members`
  );

  await set(membersRef, {
    [currentUser.uid]: true,
    [otherUid]: true
  });

  await set(
    ref(db, `chats/${chatId}/createdAt`),
    Date.now()
  );

  const verifySnapshot = await get(chatRef);

  if (!verifySnapshot.exists()) {
    throw new Error("ساخت گفتگو انجام نشد.");
  }

  const chat = verifySnapshot.val();

  if (
    chat.members?.[currentUser.uid] !== true ||
    chat.members?.[otherUid] !== true
  ) {
    throw new Error("عضویت کاربران تأیید نشد.");
  }
}


// =====================================
// USER CHAT INDEX - FIXED
// =====================================

async function updateUserChatIndexes(
  text,
  timestamp,
  incrementRecipientUnread = false
) {
  if (!currentUser || !otherUid || !chatId) {
    throw new Error("اطلاعات گفتگو ناقص است.");
  }

  const myPath =
    `userChats/${currentUser.uid}/${chatId}`;

  const otherPath =
    `userChats/${otherUid}/${chatId}`;

  const updates = {};

  // Update my chat index
  updates[`${myPath}/otherUid`] = otherUid;
  updates[`${myPath}/lastMessage`] = text;
  updates[`${myPath}/lastMessageTime`] = timestamp;

  // Update recipient chat index
  updates[`${otherPath}/otherUid`] = currentUser.uid;
  updates[`${otherPath}/lastMessage`] = text;
  updates[`${otherPath}/lastMessageTime`] = timestamp;

  // Increment recipient unread count without reading recipient index
  if (incrementRecipientUnread) {
    updates[`${otherPath}/unreadCount`] = increment(1);
  }

  // Atomic update for both users
  await update(ref(db), updates);
}


// =====================================
// RESET UNREAD
// =====================================

async function resetUnreadCount() {
  const chatIndexRef = ref(
    db,
    `userChats/${currentUser.uid}/${chatId}`
  );

  const result = await runTransaction(
    chatIndexRef,

    current => {
      if (!current) {
        return {
          otherUid: otherUid,
          lastMessage: "",
          lastMessageTime: 0,
          unreadCount: 0
        };
      }

      return {
        ...current,
        unreadCount: 0
      };
    }
  );

  if (!result.committed) {
    console.warn("Unread reset transaction not committed.");
  }
}


// =====================================
// RECEIPTS
// =====================================

async function markIncomingMessages() {
  if (!chatId || !messagesCache) return;

  const updates = {};

  Object.entries(messagesCache).forEach(
    ([messageId, message]) => {

      if (
        !message ||
        message.sender === currentUser.uid ||
        message.deleted
      ) {
        return;
      }

      if (deletedForCache[messageId]) return;

      const receipt =
        receiptsCache[messageId]?.[currentUser.uid];

      if (receipt !== "read") {
        updates[
          `chats/${chatId}/receipts/${messageId}/${currentUser.uid}`
        ] = "read";
      }
    }
  );

  if (Object.keys(updates).length) {
    try {
      await update(ref(db), updates);
    } catch (error) {
      console.error("Read receipt error:", error);
    }
  }
}


// =====================================
// MESSAGE LISTENER
// =====================================

function listenMessages() {
  messageListener = onValue(
    ref(db, "chats/" + chatId + "/messages"),

    async snapshot => {
      messagesCache = snapshot.val() || {};

      messagesLoaded = true;

      renderMessages();

      try {
        await resetUnreadCount();
      } catch (error) {
        console.error("Unread reset error:", error);
      }

      await markIncomingMessages();
    },

    error => {
      console.error("Messages error:", error);
      showError("دریافت پیام‌ها با مشکل مواجه شد.");
    }
  );
}


// =====================================
// RECEIPTS LISTENER
// =====================================

function listenReceipts() {
  onValue(
    ref(db, "chats/" + chatId + "/receipts"),

    snapshot => {
      receiptsCache = snapshot.val() || {};
      renderMessages();
    },

    error => {
      console.error("Receipts error:", error);
    }
  );
}


// =====================================
// DELETED FOR ME
// =====================================

function listenDeletedFor() {
  onValue(
    ref(
      db,
      `chats/${chatId}/deletedFor/${currentUser.uid}`
    ),

    snapshot => {
      deletedForCache = snapshot.val() || {};
      renderMessages();
    },

    error => {
      console.error("Deleted messages error:", error);
    }
  );
}


// =====================================
// RENDER MESSAGES
// =====================================

function renderMessages() {
  if (!messagesLoaded) return;

  const entries = Object.entries(messagesCache)
    .sort((a, b) => {
      return (a[1]?.createdAt || 0) -
        (b[1]?.createdAt || 0);
    });

  const visibleMessages = entries.filter(
    ([messageId]) => !deletedForCache[messageId]
  );

  if (visibleMessages.length === 0) {
    messagesContainer.innerHTML = `
      <div class="loading-messages">
        هنوز پیامی وجود ندارد.<br>
        اولین پیام را ارسال کن!
      </div>
    `;

    return;
  }

  messagesContainer.innerHTML = visibleMessages.map(
    ([messageId, message]) => {

      if (!message) return "";

      const mine = message.sender === currentUser.uid;
      const deleted = message.deleted === true;

      const reply = message.replyTo;

      let replyHTML = "";

      if (reply) {
        replyHTML = `
          <div class="reply-quote">
            <strong>${escapeHTML(reply.senderName || "کاربر")}</strong>
            <p>${escapeHTML(reply.text || "پیام")}</p>
          </div>
        `;
      }

      const textHTML = deleted
        ? `
          <div class="message-deleted">
            این پیام حذف شده است.
          </div>
        `
        : `
          <div class="message-text">
            ${escapeHTML(message.text || "")}
          </div>
        `;

      const receipt = receiptsCache[messageId] || {};
      const values = Object.values(receipt);

      const delivered =
        values.includes("delivered") ||
        values.includes("read");

      const read = values.includes("read");

      let ticks = "";

      if (mine && !deleted) {
        ticks = `
          <span class="message-ticks ${read ? "read" : ""}">
            ${read ? "✓✓" : delivered ? "✓✓" : "✓"}
          </span>
        `;
      }

      return `
        <div
          class="message ${mine ? "mine" : "theirs"}"
          data-message-id="${escapeHTML(messageId)}"
        >

          <button
            type="button"
            class="message-menu-btn"
            data-action="menu"
            data-id="${escapeHTML(messageId)}"
          >⋮</button>

          ${replyHTML}
          ${textHTML}

          <div class="message-footer">

            ${
              message.edited && !deleted
                ? `<span class="edited-label">ویرایش‌شده</span>`
                : ""
            }

            <span class="message-time">
              ${formatTime(message.createdAt || Date.now())}
            </span>

            ${ticks}

          </div>
        </div>
      `;
    }
  ).join("");

  scrollToBottom();
}


// =====================================
// SCROLL
// =====================================

function scrollToBottom() {
  requestAnimationFrame(() => {
    chatContent.scrollTop = chatContent.scrollHeight;
  });
}


// =====================================
// REPLY PREVIEW
// =====================================

function setupReplyPreview() {
  let preview = document.getElementById("replyPreview");

  if (!preview) {
    preview = document.createElement("div");

    preview.id = "replyPreview";
    preview.className = "reply-preview";

    composer.parentNode.insertBefore(preview, composer);
  }

  if (!replyDraft) {
    preview.classList.remove("visible");
    preview.innerHTML = "";
    return;
  }

  preview.classList.add("visible");

  preview.innerHTML = `
    <strong>
      پاسخ به ${escapeHTML(replyDraft.senderName)}
    </strong>

    <p>${escapeHTML(replyDraft.text)}</p>

    <button type="button" id="cancelReply">×</button>
  `;

  document
    .getElementById("cancelReply")
    .addEventListener("click", cancelReply);
}


function cancelReply() {
  replyDraft = null;
  setupReplyPreview();
}


// =====================================
// MESSAGE MENU
// =====================================

function closeMessageMenus() {
  document
    .querySelectorAll(".message-action-menu")
    .forEach(menu => menu.remove());

  document
    .querySelectorAll(".message-menu-backdrop")
    .forEach(item => item.remove());
}


function openMessageMenu(messageId, element) {
  closeMessageMenus();

  const message = messagesCache[messageId];

  if (!message) return;

  const mine = message.sender === currentUser.uid;

  const menu = document.createElement("div");
  menu.className = "message-action-menu";

  const replyButton = document.createElement("button");
  replyButton.textContent = "پاسخ دادن";

  replyButton.onclick = () => {
    replyToMessage(messageId);
    closeMessageMenus();
  };

  menu.appendChild(replyButton);

  if (mine && !message.deleted) {
    const editButton = document.createElement("button");
    editButton.textContent = "ویرایش پیام";

    editButton.onclick = () => {
      editMessage(messageId);
      closeMessageMenus();
    };

    menu.appendChild(editButton);
  }

  const deleteMeButton = document.createElement("button");
  deleteMeButton.textContent = "حذف برای من";

  deleteMeButton.onclick = () => {
    deleteForMe(messageId);
    closeMessageMenus();
  };

  menu.appendChild(deleteMeButton);

  if (mine && !message.deleted) {
    const deleteAllButton = document.createElement("button");
    deleteAllButton.textContent = "حذف برای همه";
    deleteAllButton.className = "danger";

    deleteAllButton.onclick = () => {
      deleteForEveryone(messageId);
      closeMessageMenus();
    };

    menu.appendChild(deleteAllButton);
  }

  element.appendChild(menu);

  const backdrop = document.createElement("div");
  backdrop.className = "message-menu-backdrop";
  backdrop.onclick = closeMessageMenus;

  document.body.appendChild(backdrop);
}


// =====================================
// REPLY
// =====================================

function replyToMessage(messageId) {
  const message = messagesCache[messageId];

  if (!message) return;

  replyDraft = {
    messageId: messageId,
    sender: message.sender,

    senderName:
      message.sender === currentUser.uid
        ? "شما"
        : getDisplayName(personData),

    text: message.deleted
      ? "پیام حذف شده است"
      : message.text || ""
  };

  setupReplyPreview();
  messageInput.focus();
}


// =====================================
// EDIT
// =====================================

async function editMessage(messageId) {
  const message = messagesCache[messageId];

  if (
    !message ||
    message.sender !== currentUser.uid ||
    message.deleted
  ) {
    return;
  }

  const newText = prompt(
    "متن جدید پیام را وارد کنید:",
    message.text || ""
  );

  if (newText === null) return;

  const cleanText = newText.trim();

  if (!cleanText) {
    alert("متن پیام نمی‌تواند خالی باشد.");
    return;
  }

  if (cleanText.length > 4000) {
    alert("حداکثر طول پیام ۴۰۰۰ کاراکتر است.");
    return;
  }

  try {
    await update(
      ref(db, `chats/${chatId}/messages/${messageId}`),
      {
        text: cleanText,
        edited: true,
        editedAt: Date.now()
      }
    );

    const lastSnapshot = await get(
      ref(db, `chats/${chatId}/lastMessage`)
    );

    const lastMessage = lastSnapshot.val();

    if (
      lastMessage &&
      lastMessage.createdAt === message.createdAt
    ) {
      await updateUserChatIndexes(
        cleanText,
        message.createdAt,
        false
      );
    }

  } catch (error) {
    console.error("Edit error:", error);
    alert("ویرایش پیام انجام نشد.");
  }
}


// =====================================
// DELETE FOR ME
// =====================================

async function deleteForMe(messageId) {
  const confirmed = confirm(
    "این پیام فقط از گفتگوهای شما حذف شود؟"
  );

  if (!confirmed) return;

  try {
    await set(
      ref(
        db,
        `chats/${chatId}/deletedFor/${currentUser.uid}/${messageId}`
      ),
      true
    );
  } catch (error) {
    console.error("Delete for me error:", error);
    alert("حذف پیام انجام نشد.");
  }
}


// =====================================
// DELETE FOR EVERYONE
// =====================================

async function deleteForEveryone(messageId) {
  const confirmed = confirm(
    "پیام برای هر دو نفر حذف شود؟"
  );

  if (!confirmed) return;

  try {
    const message = messagesCache[messageId];

    await update(
      ref(db, `chats/${chatId}/messages/${messageId}`),
      {
        text: "",
        deleted: true,
        deletedAt: Date.now()
      }
    );

    const lastSnapshot = await get(
      ref(db, `chats/${chatId}/lastMessage`)
    );

    const lastMessage = lastSnapshot.val();

    if (
      message &&
      lastMessage &&
      lastMessage.createdAt === message.createdAt
    ) {
      await updateUserChatIndexes(
        "پیام حذف شده است",
        message.createdAt,
        false
      );
    }

  } catch (error) {
    console.error("Delete for everyone error:", error);
    alert("حذف پیام برای همه انجام نشد.");
  }
}


// =====================================
// SEND MESSAGE
// =====================================

async function sendMessage(event) {
  event.preventDefault();

  const text = messageInput.value.trim();

  if (!text || !chatId) return;

  if (text.length > 4000) {
    alert("حداکثر طول پیام ۴۰۰۰ کاراکتر است.");
    return;
  }

  const sendButton =
    messageForm.querySelector(".send-btn");

  if (sendButton) {
    sendButton.disabled = true;
  }

  const createdAt = Date.now();

  let messageSaved = false;

  try {
    const messageRef = push(
      ref(db, `chats/${chatId}/messages`)
    );

    const message = {
      sender: currentUser.uid,
      text: text,
      createdAt: createdAt
    };

    if (replyDraft) {
      message.replyTo = {
        messageId: replyDraft.messageId,
        sender: replyDraft.sender,
        senderName: replyDraft.senderName,
        text: replyDraft.text
      };
    }

    await set(messageRef, message);

    messageSaved = true;

        // Update central last message

    await runTransaction(
      ref(db, `chats/${chatId}/lastMessage`),

      current => {
        if (
          !current ||
          !current.createdAt ||
          current.createdAt <= createdAt
        ) {
          return {
            sender: currentUser.uid,
            text: text,
            createdAt: createdAt,
            deleted: false
          };
        }

        return current;
      }
    );

    messageInput.value = "";

    replyDraft = null;
    setupReplyPreview();

    scrollToBottom();

    // Update chat indexes atomically

    try {
      await updateUserChatIndexes(
        text,
        createdAt,
        true
      );

      userChatsUpdateWarningShown = false;

    } catch (indexError) {
      console.error("User chats update error:", indexError);

      alert(
        "ایندکس گفتگو همگام نشد:\n" +
        (indexError.code || "") +
        "\n" +
        (indexError.message || "")
      );

      if (!userChatsUpdateWarningShown) {
        alert(
          "پیام ارسال شد، اما فهرست گفتگوها یا شمارنده همگام نشد."
        );

        userChatsUpdateWarningShown = true;
      }
    }

  } catch (error) {
    console.error("Send message error:", error);

    if (messageSaved) {
      alert(
        "پیام ارسال شد، اما به‌روزرسانی اطلاعات گفتگو با مشکل مواجه شد."
      );
    } else {
      alert(
        "ارسال پیام انجام نشد. اتصال اینترنت و قوانین Firebase را بررسی کن."
      );
    }

  } finally {
    if (sendButton) {
      sendButton.disabled = false;
    }

    messageInput.focus();
  }
}


// =====================================
// EVENT LISTENERS
// =====================================

messagesContainer.addEventListener("click", event => {
  const button = event.target.closest(
    '[data-action="menu"]'
  );

  if (!button) return;

  const messageId = button.dataset.id;

  const messageElement =
    button.closest(".message");

  if (messageId && messageElement) {
    openMessageMenu(messageId, messageElement);
  }
});


backBtn.addEventListener("click", () => {
  window.location.href = "./chat.html";
});


moreBtn.addEventListener("click", () => {
  alert(
    "تنظیمات بیشتر گفتگو در نسخه‌های بعدی اضافه می‌شود."
  );
});


messageForm.addEventListener(
  "submit",
  sendMessage
);


if (emojiBtn) {
  emojiBtn.addEventListener("click", () => {
    messageInput.value += " 😊";
    messageInput.focus();
  });
}


if (attachmentBtn) {
  attachmentBtn.addEventListener("click", () => {
    alert(
      "ارسال فایل در نسخه‌های بعدی اضافه می‌شود."
    );
  });
}


// =====================================
// START CONVERSATION
// =====================================

onAuthStateChanged(auth, async user => {

  if (!user) {
    window.location.replace("./index.html");
    return;
  }

  if (!otherUid || otherUid === user.uid) {
    window.location.replace("./chat.html");
    return;
  }

  if (listenersStarted) return;

  listenersStarted = true;
  currentUser = user;

  try {
    await setupPresence(user.uid);

    await loadPerson();

    await initializeChat();

    await resetUnreadCount();

    listenPersonPresence();

    listenMessages();

    listenReceipts();

    listenDeletedFor();

  } catch (error) {
    console.error(
      "Conversation initialization error:",
      error
    );

    showError(
      error.message ||
      "باز کردن گفتگو با مشکل مواجه شد."
    );

    listenersStarted = false;
  }
});
