import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";

import {
  ref,
  get,
  update,
  runTransaction
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";


const profileForm = document.getElementById("profileForm");

const displayNameInput = document.getElementById("displayName");
const usernameInput = document.getElementById("username");
const bioInput = document.getElementById("bio");

const avatarPreview = document.getElementById("avatarPreview");
const avatarLetter = document.getElementById("avatarLetter");

const profileTitle = document.getElementById("profileTitle");
const emailText = document.getElementById("emailText");

const bioCounter = document.getElementById("bioCounter");

const saveBtn = document.getElementById("saveBtn");
const messageBox = document.getElementById("messageBox");

const usernameHelp = document.getElementById("usernameHelp");
const backBtn = document.getElementById("backBtn");

const avatarOptions = document.querySelectorAll(".avatar-option");


let currentUser = null;
let selectedAvatar = 1;
let originalUsername = "";


// Avatar classes

const avatarClasses = [
  "avatar-1",
  "avatar-2",
  "avatar-3",
  "avatar-4",
  "avatar-5",
  "avatar-6"
];


// Helpers

function showMessage(message, type = "error") {
  messageBox.textContent = message;
  messageBox.className = "message-box " + type;
}


function clearMessage() {
  messageBox.textContent = "";
  messageBox.className = "message-box";
}


function cleanUsername(value) {
  return value.trim().replace(/^@/, "").toLowerCase();
}


function isValidUsername(username) {
  return /^[a-z0-9_]{3,20}$/.test(username);
}


function updateAvatar() {
  const name = displayNameInput.value.trim();

  avatarLetter.textContent = name
    ? name.charAt(0).toUpperCase()
    : "M";

  profileTitle.textContent = name || "کاربر MXT";

  avatarPreview.className =
    "avatar " + avatarClasses[selectedAvatar - 1];
}


function setSelectedAvatar(number) {
  selectedAvatar = number;

  avatarOptions.forEach(option => {
    option.classList.toggle(
      "selected",
      Number(option.dataset.avatar) === number
    );
  });

  updateAvatar();
}


// Load profile

async function loadProfile(user) {
  const snapshot = await get(ref(db, "users/" + user.uid));

  const data = snapshot.val() || {};

  displayNameInput.value = data.displayName || data.name || "";

  usernameInput.value = data.username || "";
  originalUsername = cleanUsername(data.username || "");

  bioInput.value = data.bio || "";

  emailText.textContent = user.email || "نامشخص";

  setSelectedAvatar(Number(data.avatar) || 1);

  updateBioCounter();
  updateAvatar();
}


// Bio counter

function updateBioCounter() {
  bioCounter.textContent =
    bioInput.value.length.toLocaleString("fa-IR");
}

bioInput.addEventListener("input", updateBioCounter);


// Live avatar preview

displayNameInput.addEventListener("input", updateAvatar);


// Avatar selection

avatarOptions.forEach(option => {
  option.addEventListener("click", () => {
    const number = Number(option.dataset.avatar);

    if (number >= 1 && number <= 6) {
      setSelectedAvatar(number);
    }
  });
});


// Username reservation

async function reserveUsername(username) {
  const usernameRef = ref(db, "usernames/" + username);

  const result = await runTransaction(usernameRef, current => {
    if (current === null || current === currentUser.uid) {
      return currentUser.uid;
    }

    return;
  });

  return result.committed;
}


// Release old username

async function releaseOldUsername(username) {
  if (!username || username === originalUsername) {
    return;
  }

  const usernameRef = ref(db, "usernames/" + username);

  const result = await runTransaction(usernameRef, current => {
    if (current === currentUser.uid) {
      return null;
    }

    return;
  });

  if (!result.committed) {
    console.warn("Could not release old username.");
  }
}


// Save profile

profileForm.addEventListener("submit", async event => {
  event.preventDefault();

  clearMessage();

  if (!currentUser) return;

  const displayName = displayNameInput.value.trim();
  const username = cleanUsername(usernameInput.value);
  const bio = bioInput.value.trim();

  if (displayName.length < 2) {
    showMessage("نام نمایشی باید حداقل ۲ کاراکتر باشد.");
    return;
  }

  if (displayName.length > 30) {
    showMessage("نام نمایشی نباید بیشتر از ۳۰ کاراکتر باشد.");
    return;
  }

  if (!isValidUsername(username)) {
    showMessage(
      "نام کاربری باید ۳ تا ۲۰ کاراکتر و شامل حروف انگلیسی، عدد یا زیرخط باشد."
    );
    return;
  }

  if (bio.length > 120) {
    showMessage("بیوگرافی بیش از حد طولانی است.");
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = "در حال ذخیره...";

  let reservedNewUsername = false;

  try {
    // Reserve new username before saving profile
    if (username !== originalUsername) {
      const reserved = await reserveUsername(username);

      if (!reserved) {
        showMessage("این نام کاربری قبلاً انتخاب شده است.");
        return;
      }

      reservedNewUsername = true;
    }

    const profileData = {
      displayName,
      username,
      bio,
      avatar: selectedAvatar,
      email: currentUser.email || "",
      uid: currentUser.uid,
      updatedAt: Date.now()
    };

    await update(
      ref(db, "users/" + currentUser.uid),
      profileData
    );

    if (reservedNewUsername) {
      await releaseOldUsername(originalUsername);
    }

    originalUsername = username;

    usernameInput.value = username;

    showMessage("تغییرات پروفایل با موفقیت ذخیره شد.", "success");

  } catch (error) {
    console.error("Profile save error:", error);

    // If saving the profile failed, release the new reservation.
    if (reservedNewUsername) {
      try {
        await releaseOldUsername(username);
      } catch (releaseError) {
        console.error("Username cleanup error:", releaseError);
      }
    }

    showMessage("ذخیره اطلاعات انجام نشد. اتصال و قوانین Firebase را بررسی کن.");

  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = "ذخیره تغییرات";
  }
});


// Back button

backBtn.addEventListener("click", () => {
  window.location.href = "./chat.html";
});


// Authentication

onAuthStateChanged(auth, async user => {
  if (!user) {
    window.location.replace("./index.html");
    return;
  }

  currentUser = user;

  try {
    await loadProfile(user);
  } catch (error) {
    console.error("Profile loading error:", error);

    showMessage("دریافت اطلاعات پروفایل انجام نشد.");
  }
});
