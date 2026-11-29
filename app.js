import { auth, db } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";

import {
  ref,
  set
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";


const authForm = document.getElementById("authForm");

const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const confirmPasswordInput = document.getElementById("confirmPassword");

const confirmGroup = document.getElementById("confirmGroup");

const loginTab = document.getElementById("loginTab");
const registerTab = document.getElementById("registerTab");

const submitBtn = document.getElementById("submitBtn");
const messageBox = document.getElementById("messageBox");

const togglePassword = document.getElementById("togglePassword");

let currentMode = "login";


// بررسی وضعیت ورود کاربر
onAuthStateChanged(auth, (user) => {
  if (user) {
    window.location.replace("./chat.html");
  }
});


// نمایش پیام
function showMessage(message, type = "error") {
  messageBox.textContent = message;
  messageBox.className = "message-box " + type;
}


// پاک کردن پیام
function clearMessage() {
  messageBox.textContent = "";
  messageBox.className = "message-box";
}


// تغییر حالت ورود و ثبت‌نام
function setMode(mode) {
  currentMode = mode;

  clearMessage();

  if (mode === "login") {
    loginTab.classList.add("active");
    registerTab.classList.remove("active");

    confirmGroup.hidden = true;
    confirmPasswordInput.required = false;

    passwordInput.autocomplete = "current-password";

    submitBtn.textContent = "ورود به حساب";
  } else {
    registerTab.classList.add("active");
    loginTab.classList.remove("active");

    confirmGroup.hidden = false;
    confirmPasswordInput.required = true;

    passwordInput.autocomplete = "new-password";

    submitBtn.textContent = "ساخت حساب کاربری";
  }
}

loginTab.addEventListener("click", () => {
  setMode("login");
});

registerTab.addEventListener("click", () => {
  setMode("register");
});


// نمایش و مخفی کردن رمز عبور
togglePassword.addEventListener("click", () => {
  const isPassword = passwordInput.type === "password";

  passwordInput.type = isPassword ? "text" : "password";

  togglePassword.textContent = isPassword ? "◎" : "◉";
});


// تبدیل خطاهای Firebase به پیام فارسی
function getErrorMessage(error) {
  const code = error.code || "";

  const errors = {
    "auth/invalid-email": "فرمت ایمیل معتبر نیست.",
    "auth/user-not-found": "حسابی با این ایمیل پیدا نشد.",
    "auth/wrong-password": "رمز عبور اشتباه است.",
    "auth/invalid-credential": "ایمیل یا رمز عبور اشتباه است.",
    "auth/email-already-in-use": "این ایمیل قبلاً ثبت شده است.",
    "auth/weak-password": "رمز عبور باید حداقل ۶ کاراکتر باشد.",
    "auth/network-request-failed": "اتصال اینترنت را بررسی کنید.",
    "auth/too-many-requests": "تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کنید.",
    "auth/operation-not-allowed": "ورود با ایمیل و رمز عبور در Firebase فعال نیست."
  };

  return errors[code] || "مشکلی پیش آمد. دوباره تلاش کنید.";
}


// ثبت‌نام کاربر
async function registerUser(email, password) {
  const result = await createUserWithEmailAndPassword(
    auth,
    email,
    password
  );

  const user = result.user;

  // ذخیره اطلاعات اولیه کاربر
  await set(ref(db, "users/" + user.uid), {
    uid: user.uid,
    email: user.email,
    createdAt: Date.now(),
    online: true
  });

  return user;
}


// ورود کاربر
async function loginUser(email, password) {
  const result = await signInWithEmailAndPassword(
    auth,
    email,
    password
  );

  return result.user;
}


// ارسال فرم
authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  clearMessage();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showMessage("لطفاً ایمیل و رمز عبور را وارد کنید.");
    return;
  }

  if (password.length < 6) {
    showMessage("رمز عبور باید حداقل ۶ کاراکتر باشد.");
    return;
  }

  if (currentMode === "register") {
    const confirmPassword = confirmPasswordInput.value;

    if (password !== confirmPassword) {
      showMessage("رمز عبور و تکرار آن یکسان نیستند.");
      return;
    }
  }

  submitBtn.disabled = true;

  submitBtn.textContent =
    currentMode === "login"
      ? "در حال ورود..."
      : "در حال ساخت حساب...";

  try {
    if (currentMode === "login") {
      await loginUser(email, password);

      showMessage("ورود موفقیت‌آمیز بود.", "success");
    } else {
      await registerUser(email, password);

      showMessage("حساب کاربری ساخته شد.", "success");
    }

    window.location.replace("./chat.html");

  } catch (error) {
    console.error("MXT Authentication Error:", error);

    showMessage(getErrorMessage(error));

    submitBtn.disabled = false;

    submitBtn.textContent =
      currentMode === "login"
        ? "ورود به حساب"
        : "ساخت حساب کاربری";
  }
});
