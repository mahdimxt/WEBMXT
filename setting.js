import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";

import {
    ref,
    set
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";

const soundToggle = document.getElementById("soundToggle");
const vibrationToggle = document.getElementById("vibrationToggle");
const logoutBtn = document.getElementById("logoutBtn");

soundToggle.checked =
    localStorage.getItem("mxt_sound") !== "false";

vibrationToggle.checked =
    localStorage.getItem("mxt_vibration") !== "false";

soundToggle.addEventListener("change", () => {
    localStorage.setItem("mxt_sound", soundToggle.checked);
});

vibrationToggle.addEventListener("change", () => {
    localStorage.setItem("mxt_vibration", vibrationToggle.checked);
});

let currentUser = null;

onAuthStateChanged(auth, user => {
    if (!user) {
        location.replace("index.html");
        return;
    }

    currentUser = user;
});

logoutBtn.addEventListener("click", async () => {
    if (!currentUser) return;

    const confirmed = confirm(
        "آیا از خروج از حساب خود مطمئن هستید؟"
    );

    if (!confirmed) return;

    logoutBtn.disabled = true;

    try {
        await set(ref(db, "presence/" + currentUser.uid), {
            online: false,
            lastSeen: Date.now()
        });

        await signOut(auth);

        location.replace("index.html");

    } catch (error) {
        console.error(error);
        alert("خروج انجام نشد: " + error.message);
        logoutBtn.disabled = false;
    }
});
