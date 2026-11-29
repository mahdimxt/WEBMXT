import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";

import {
    ref,
    get,
    update
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";

const onlineToggle = document.getElementById("onlineToggle");
const lastSeenToggle = document.getElementById("lastSeenToggle");
const readToggle = document.getElementById("readToggle");

const saveButton = document.getElementById("savePrivacy");
const resetButton = document.getElementById("resetPassword");

let currentUser = null;

onAuthStateChanged(auth, async user => {
    if (!user) {
        location.replace("index.html");
        return;
    }

    currentUser = user;

    try {
        const snapshot = await get(
            ref(db, "users/" + user.uid + "/privacy")
        );

        if (snapshot.exists()) {
            const privacy = snapshot.val();

            onlineToggle.checked =
                privacy.showOnline !== false;

            lastSeenToggle.checked =
                privacy.showLastSeen !== false;

            readToggle.checked =
                privacy.readReceipts !== false;
        }

    } catch (error) {
        console.error("Privacy load error:", error);
        alert("بارگذاری تنظیمات حریم خصوصی با مشکل مواجه شد.");
    }
});

saveButton.addEventListener("click", async () => {
    if (!currentUser) return;

    saveButton.disabled = true;

    try {
        await update(
            ref(db, "users/" + currentUser.uid),
            {
                privacy: {
                    showOnline: onlineToggle.checked,
                    showLastSeen: lastSeenToggle.checked,
                    readReceipts: readToggle.checked
                }
            }
        );

        alert("تنظیمات حریم خصوصی ذخیره شد.");

    } catch (error) {
        console.error(error);
        alert("ذخیره تنظیمات ناموفق بود: " + error.message);

    } finally {
        saveButton.disabled = false;
    }
});

resetButton.addEventListener("click", async () => {
    if (!currentUser || !currentUser.email) {
        alert("ایمیل حساب کاربری در دسترس نیست.");
        return;
    }

    const confirmed = confirm(
        "ایمیل بازیابی رمز عبور برای شما ارسال شود؟"
    );

    if (!confirmed) return;

    resetButton.disabled = true;

    try {
        await sendPasswordResetEmail(auth, currentUser.email);

        alert(
            "ایمیل بازیابی رمز عبور ارسال شد. صندوق ورودی ایمیل خود را بررسی کنید."
        );

    } catch (error) {
        console.error(error);
        alert("ارسال ایمیل ناموفق بود: " + error.message);

    } finally {
        resetButton.disabled = false;
    }
});
