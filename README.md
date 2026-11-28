<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>چت آنلاین</title>

<style>
* {
    box-sizing: border-box;
}

body {
    margin: 0;
    font-family: Tahoma, Arial, sans-serif;
    background: #0f172a;
    color: white;
    height: 100vh;
    overflow: hidden;
}

button, input {
    font-family: inherit;
}

#loginPage {
    height: 100vh;
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 20px;
}

.loginBox {
    width: 100%;
    max-width: 400px;
    background: #1e293b;
    padding: 30px 22px;
    border-radius: 20px;
    text-align: center;
    box-shadow: 0 10px 40px rgba(0,0,0,0.3);
}

.loginBox h1 {
    margin-top: 0;
    color: #38bdf8;
}

.loginBox p {
    color: #cbd5e1;
    line-height: 2;
}

#username {
    width: 100%;
    padding: 15px;
    border: none;
    border-radius: 12px;
    background: #334155;
    color: white;
    font-size: 16px;
    outline: none;
    margin: 15px 0;
}

#loginBtn {
    width: 100%;
    padding: 15px;
    background: #0ea5e9;
    color: white;
    border: none;
    border-radius: 12px;
    font-size: 17px;
    cursor: pointer;
}

#loginBtn:disabled {
    opacity: 0.5;
}

#loginStatus {
    margin-top: 15px;
    font-size: 13px;
    color: #fbbf24;
    word-break: break-word;
}

#chatPage {
    display: none;
    height: 100vh;
    flex-direction: column;
}

.header {
    background: #1e293b;
    padding: 15px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-shadow: 0 2px 10px rgba(0,0,0,0.2);
}

.header h2 {
    margin: 0;
    font-size: 18px;
}

.header small {
    color: #94a3b8;
}

#connectionStatus {
    font-size: 12px;
    color: #fbbf24;
    margin-top: 5px;
}

#messages {
    flex: 1;
    overflow-y: auto;
    padding: 15px;
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.message {
    max-width: 80%;
    padding: 12px;
    border-radius: 15px;
    background: #334155;
    align-self: flex-start;
    overflow-wrap: anywhere;
}

.message.mine {
    background: #0284c7;
    align-self: flex-end;
}

.sender {
    font-size: 12px;
    color: #bae6fd;
    margin-bottom: 6px;
    font-weight: bold;
}

.message.mine .sender {
    color: #e0f2fe;
}

.messageText {
    font-size: 15px;
    line-height: 1.8;
    white-space: pre-wrap;
}

.messageTime {
    font-size: 10px;
    color: #cbd5e1;
    margin-top: 6px;
    text-align: left;
}

#emptyMessage {
    text-align: center;
    color: #64748b;
    margin-top: 30px;
}

#inputArea {
    display: flex;
    gap: 8px;
    padding: 12px;
    background: #1e293b;
    padding-bottom: max(12px, env(safe-area-inset-bottom));
}

#messageInput {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: #334155;
    color: white;
    padding: 14px;
    border-radius: 12px;
    font-size: 15px;
}

#sendBtn {
    border: none;
    border-radius: 12px;
    background: #0ea5e9;
    color: white;
    padding: 0 20px;
    font-size: 16px;
    cursor: pointer;
}

#sendBtn:disabled {
    opacity: 0.5;
}

#logoutBtn {
    background: #475569;
    border: none;
    color: white;
    padding: 8px 12px;
    border-radius: 8px;
    cursor: pointer;
}

#errorBox {
    display: none;
    background: #7f1d1d;
    color: white;
    padding: 10px;
    font-size: 12px;
    text-align: center;
    overflow-wrap: anywhere;
}

</style>
</head>

<body>

<!-- صفحه ورود -->

<div id="loginPage">

    <div class="loginBox">

        <h1>💬 چت آنلاین</h1>

        <p>
            برای ورود به چت<br>
            نام خودت را وارد کن
        </p>

        <input
            id="username"
            type="text"
            placeholder="نام شما..."
            maxlength="30"
            autocomplete="nickname"
        >

        <button id="loginBtn">
            ورود به چت
        </button>

        <div id="loginStatus">
            در حال اتصال...
        </div>

    </div>

</div>


<!-- صفحه چت -->

<div id="chatPage">

    <div class="header">

        <div>
            <h2>💬 چت آنلاین</h2>
            <small id="myName"></small>
            <div id="connectionStatus">
                در حال اتصال...
            </div>
        </div>

        <button id="logoutBtn">
            خروج
        </button>

    </div>

    <div id="errorBox"></div>

    <div id="messages">

        <div id="emptyMessage">
            هنوز پیامی ارسال نشده 🌱
        </div>

    </div>

    <div id="inputArea">

        <input
            id="messageInput"
            type="text"
            placeholder="پیامت را بنویس..."
            maxlength="2000"
        >

        <button id="sendBtn">
            ارسال
        </button>

    </div>

</div>


<!-- Firebase -->

<script type="module">

import { initializeApp }
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
    getDatabase,
    ref,
    push,
    onChildAdded,
    serverTimestamp
}
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
    getAuth,
    signInAnonymously,
    onAuthStateChanged
}
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


/* تنظیمات Firebase */

const firebaseConfig = {

    apiKey: "AIzaSyCJN6zuRZ1_m1TLxfoHoOr7Bk1DJgow6co",

    authDomain: "chat-2a9ab.firebaseapp.com",

    databaseURL:
    "https://chat-2a9ab-default-rtdb.europe-west1.firebasedatabase.app",

    projectId: "chat-2a9ab",

    storageBucket: "chat-2a9ab.firebasestorage.app",

    messagingSenderId: "396770865289",

    appId: "1:396770865289:web:4fccad09ebad019c381658"

};


/* راه‌اندازی Firebase */

const app = initializeApp(firebaseConfig);

const database = getDatabase(app);

const auth = getAuth(app);


/* عناصر صفحه */

const loginPage = document.getElementById("loginPage");

const chatPage = document.getElementById("chatPage");

const usernameInput = document.getElementById("username");

const loginBtn = document.getElementById("loginBtn");

const loginStatus = document.getElementById("loginStatus");

const messagesBox = document.getElementById("messages");

const messageInput = document.getElementById("messageInput");

const sendBtn = document.getElementById("sendBtn");

const connectionStatus =
document.getElementById("connectionStatus");

const myName = document.getElementById("myName");

const logoutBtn = document.getElementById("logoutBtn");

const errorBox = document.getElementById("errorBox");


/* متغیرها */

let currentUser = null;

let currentUsername = "";

let messagesStarted = false;


/* نمایش خطا */

function showError(message) {

    errorBox.style.display = "block";

    errorBox.textContent = message;

}


/* مخفی کردن خطا */

function hideError() {

    errorBox.style.display = "none";

    errorBox.textContent = "";

}


/* وضعیت اتصال */

const connectedRef = ref(database, ".info/connected");

import { onValue }
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

onValue(connectedRef, (snapshot) => {

    if (snapshot.val() === true) {

        connectionStatus.textContent = "🟢 متصل";

    } else {

        connectionStatus.textContent = "🔴 قطع اتصال";

    }

});


/* ورود ناشناس */

loginStatus.textContent = "در حال اتصال به Firebase...";

signInAnonymously(auth)
.then(() => {

    loginStatus.textContent =
    "اتصال برقرار شد؛ نامت را وارد کن.";

    loginBtn.disabled = false;

})
.catch((error) => {

    loginStatus.textContent =
    "خطای اتصال: " + error.message;

    loginBtn.disabled = false;

    console.error(error);

});


/* بررسی کاربر */

onAuthStateChanged(auth, (user) => {

    if (user) {

        currentUser = user;

    }

});


/* ورود به چت */

loginBtn.addEventListener("click", async () => {

    hideError();

    const name = usernameInput.value.trim();

    if (name.length < 2) {

        loginStatus.textContent =
        "نام باید حداقل ۲ حرف داشته باشد.";

        return;

    }

    loginBtn.disabled = true;

    loginStatus.textContent =
    "در حال ورود به چت...";

    try {

        if (!auth.currentUser) {

            await signInAnonymously(auth);

        }

        currentUser = auth.currentUser;

        if (!currentUser) {

            throw new Error("کاربر احراز هویت نشد.");

        }

        currentUsername = name;

        localStorage.setItem("chatUsername", name);

        myName.textContent = "👤 " + name;

        loginPage.style.display = "none";

        chatPage.style.display = "flex";

        loginStatus.textContent = "";

        startMessages();

        messageInput.focus();

    } catch (error) {

        loginStatus.textContent =
        "ورود ناموفق: " + error.message;

        console.error(error);

    }

    loginBtn.disabled = false;

});


/* ذخیره نام قبلی */

const savedName = localStorage.getItem("chatUsername");

if (savedName) {

    usernameInput.value = savedName;

}


/* شروع دریافت پیام‌ها */

function startMessages() {

    if (messagesStarted) return;

    messagesStarted = true;

    const messagesRef = ref(database, "messages");

    onChildAdded(messagesRef, (snapshot) => {

        const message = snapshot.val();

        if (!message) return;

        displayMessage(message);

    }, (error) => {

        showError("خطا در دریافت پیام‌ها: " + error.message);

        console.error(error);

    });

}


/* نمایش پیام */

function displayMessage(message) {

    const empty = document.getElementById("emptyMessage");

    if (empty) {

        empty.remove();

    }

    const messageElement = document.createElement("div");

    messageElement.classList.add("message");

    if (
        currentUser &&
        message.uid === currentUser.uid
    ) {

        messageElement.classList.add("mine");

    }


    const senderElement = document.createElement("div");

    senderElement.className = "sender";

    senderElement.textContent =
    message.name || "کاربر";


    const textElement = document.createElement("div");

    textElement.className = "messageText";

    textElement.textContent =
    message.text || "";


    const timeElement = document.createElement("div");

    timeElement.className = "messageTime";

    let date = new Date();

    if (message.timestamp) {

        date = new Date(message.timestamp);

    }

    timeElement.textContent =
    date.toLocaleTimeString("fa-IR", {
        hour: "2-digit",
        minute: "2-digit"
    });


    messageElement.appendChild(senderElement);

    messageElement.appendChild(textElement);

    messageElement.appendChild(timeElement);

    messagesBox.appendChild(messageElement);


    messagesBox.scrollTop =
    messagesBox.scrollHeight;

}


/* ارسال پیام */

async function sendMessage() {

    hideError();

    const text = messageInput.value.trim();

    if (!text) return;

    if (!currentUser) {

        showError("ابتدا وارد چت شو.");

        return;

    }

    sendBtn.disabled = true;

    try {

        const messagesRef = ref(database, "messages");

        await push(messagesRef, {

            uid: currentUser.uid,

            name: currentUsername,

            text: text,

            timestamp: Date.now()

        });

        messageInput.value = "";

        messageInput.focus();

    } catch (error) {

        showError("ارسال پیام ناموفق بود: " + error.message);

        console.error(error);

    }

    sendBtn.disabled = false;

}


/* کلیک ارسال */

sendBtn.addEventListener("click", sendMessage);


/* ارسال با Enter */

messageInput.addEventListener("keydown", (event) => {

    if (event.key === "Enter") {

        sendMessage();

    }

});


/* خروج */

logoutBtn.addEventListener("click", () => {

    chatPage.style.display = "none";

    loginPage.style.display = "flex";

    messageInput.value = "";

    loginStatus.textContent =
    "نامت را وارد کن تا دوباره وارد شوی.";

});


</script>

</body>
</html>
