
let chats = JSON.parse(localStorage.getItem("flexChats") || "[]");
let activeChat = null;
let busy = false;

const messages = document.getElementById("messages");
const input = document.getElementById("userInput");
const welcome = document.getElementById("welcome");
const sendBtn = document.getElementById("sendBtn");

function saveChats() {
    localStorage.setItem("flexChats", JSON.stringify(chats));
}

function createChat() {
    return {
        id: Date.now().toString() + Math.random(),
        title: "New Chat",
        messages: []
    };
}

function newChat() {
    activeChat = createChat();
    chats.unshift(activeChat);
    saveChats();
    renderChat();
    renderHistory();
    input.focus();
}

function renderHistory() {
    const history = document.getElementById("chatHistory");
    history.innerHTML = "";

    chats.forEach(chat => {
        const item = document.createElement("div");
        item.className = "history-item" +
            (activeChat?.id === chat.id ? " active" : "");

        item.textContent = chat.title;
        item.title = chat.title;

        item.onclick = () => {
            activeChat = chat;
            renderChat();
            renderHistory();
        };

        history.appendChild(item);
    });
}

function addMessage(role, text) {
    const div = document.createElement("div");
    div.className = "message " + role;

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = role === "user" ? "U" : "F";

    const content = document.createElement("div");
    content.className = "message-content";
    content.textContent = text;

    div.appendChild(avatar);
    div.appendChild(content);
    messages.appendChild(div);

    document.getElementById("chatArea").scrollTop =
        document.getElementById("chatArea").scrollHeight;
}

function renderChat() {
    messages.innerHTML = "";
    welcome.style.display =
        activeChat && activeChat.messages.length ? "none" : "block";

    if (!activeChat) return;

    activeChat.messages.forEach(msg => {
        addMessage(msg.role, msg.text);
    });
}

function clearChat() {
    if (!activeChat || !confirm("Clear this conversation?")) return;

    activeChat.messages = [];
    activeChat.title = "New Chat";

    saveChats();
    renderChat();
    renderHistory();
}

function suggest(text) {
    input.value = text;
    sendMessage();
}

async function sendMessage() {
    const message = input.value.trim();

    if (!message || busy) return;

    if (!activeChat) {
        activeChat = createChat();
        chats.unshift(activeChat);
    }

    busy = true;
    sendBtn.disabled = true;
    input.value = "";

    welcome.style.display = "none";

    const history = activeChat.messages
        .slice(-20)
        .map(m => ({ role: m.role, text: m.text }));

    activeChat.messages.push({
        role: "user",
        text: message
    });

    addMessage("user", message);

    if (activeChat.title === "New Chat") {
        activeChat.title = message.slice(0, 32);
    }

    const typing = document.createElement("div");
    typing.className = "typing";
    typing.textContent = "Flex AI is thinking...";
    messages.appendChild(typing);

    try {
        const response = await fetch("/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: message,
                history: history
            })
        });

        const data = await response.json();

        typing.remove();

        if (!response.ok) {
            throw new Error(data.reply || "Request failed.");
        }

        activeChat.messages.push({
            role: "model",
            text: data.reply
        });

        addMessage("model", data.reply);

    } catch (error) {
        typing.remove();

        const errorText = error.message ||
            "Unable to connect to Flex AI.";

        activeChat.messages.push({
            role: "model",
            text: errorText
        });

        addMessage("model", errorText);

    } finally {
        busy = false;
        sendBtn.disabled = false;
        saveChats();
        renderHistory();
    }
}

function toggleSidebar() {
    document.getElementById("sidebar").classList.toggle("open");
}

input.addEventListener("keydown", function(event) {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
});

if (chats.length > 0) {
    activeChat = chats[0];
} else {
    activeChat = createChat();
    chats.push(activeChat);
    saveChats();
}

renderChat();
renderHistory();
