import PieSocket from "piesocket-js";
import "./style.css";

const apiKey = import.meta.env.VITE_PIESOCKET_API_KEY;
const clusterId = import.meta.env.VITE_PIESOCKET_CLUSTER_ID;

const statusEl = document.querySelector("#connection-status");
const joinForm = document.querySelector("#join-form");
const usernameInput = document.querySelector("#username");
const roomInput = document.querySelector("#room");
const joinButton = document.querySelector("#join-button");
const messagesEl = document.querySelector("#messages");
const messageForm = document.querySelector("#message-form");
const messageInput = document.querySelector("#message-input");
const sendButton = document.querySelector("#send-button");

let channel = null;
let currentUser = "";
let currentRoom = "";

function setStatus(message, state = "") {
  statusEl.textContent = message;
  statusEl.dataset.state = state;
}

function addMessage({ sender, text, sentAt }) {
  const emptyState = messagesEl.querySelector(".empty-state");
  if (emptyState) emptyState.remove();

  const item = document.createElement("article");
  item.className = "message";

  const meta = document.createElement("div");
  meta.className = "message-meta";

  const name = document.createElement("strong");
  name.textContent = sender || "Guest";

  const time = document.createElement("time");
  const date = sentAt ? new Date(sentAt) : new Date();
  time.textContent = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const body = document.createElement("p");
  body.textContent = text || "";

  meta.append(name, time);
  item.append(meta, body);
  messagesEl.append(item);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function showSystemMessage(message) {
  const item = document.createElement("p");
  item.className = "system-message";
  item.textContent = message;
  messagesEl.append(item);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

joinForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!apiKey || !clusterId) {
    setStatus("Add your API details in .env", "error");
    showSystemMessage("Missing PieSocket configuration. Copy .env.example to .env and add your cluster ID and API key.");
    return;
  }

  currentUser = usernameInput.value.trim();
  currentRoom = roomInput.value.trim();

  if (!currentUser || !currentRoom) return;

  joinButton.disabled = true;
  setStatus("Connecting…");

  try {
    const pieSocket = new PieSocket({
      version: 4,
      notifySelf: true,
      clusterId,
      apiKey
    });

    channel = await pieSocket.subscribe(currentRoom);

    channel.listen("chat-message", (data) => {
      // Ignore malformed events so one bad payload does not break the UI.
      if (!data || typeof data.text !== "string") return;
      addMessage(data);
    });

    messagesEl.replaceChildren();
    showSystemMessage(`You joined #${currentRoom}. Share this room name with another person.`);
    messageInput.disabled = false;
    sendButton.disabled = false;
    usernameInput.disabled = true;
    roomInput.disabled = true;
    joinButton.textContent = "Joined";
    setStatus("Connected", "connected");
  } catch (error) {
    console.error("PieSocket connection failed:", error);
    setStatus("Connection failed", "error");
    showSystemMessage("Could not join the room. Check your PieSocket cluster ID, API key, and network connection, then refresh.");
    joinButton.disabled = false;
  }
});

messageForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const text = messageInput.value.trim();
  if (!text || !channel) return;

  const payload = {
    sender: currentUser,
    text,
    sentAt: new Date().toISOString()
  };

  try {
    channel.publish("chat-message", payload);
    messageInput.value = "";
    messageInput.focus();
  } catch (error) {
    console.error("Message publish failed:", error);
    showSystemMessage("Message could not be sent. Check the browser console for details.");
  }
});
