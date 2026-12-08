
import PieSocket from "piesocket-js";
import "./style.css";

// ------------------------------
// PieSocket configuration
// ------------------------------

const apiKey = import.meta.env.VITE_PIESOCKET_API_KEY;
const clusterId = import.meta.env.VITE_PIESOCKET_CLUSTER_ID;

// ------------------------------
// HTML elements
// ------------------------------

const statusEl = document.querySelector("#connection-status");
const joinForm = document.querySelector("#join-form");
const usernameInput = document.querySelector("#username");
const roomInput = document.querySelector("#room");
const joinButton = document.querySelector("#join-button");
const messagesEl = document.querySelector("#messages");
const typingIndicator = document.querySelector("#typing-indicator");
const messageForm = document.querySelector("#message-form");
const messageInput = document.querySelector("#message-input");
const sendButton = document.querySelector("#send-button");

// ------------------------------
// Application state
// ------------------------------

let channel = null;
let currentUser = "";
let currentRoom = "";

let isTyping = false;

// Timer for periodically sending typing events
let typingHeartbeatInterval = null;

// Timer for detecting when the current user stops typing
let typingInactivityTimeout = null;

// Unique ID for this browser session
const userId = crypto.randomUUID();

// Other users who are currently typing
const typingUsers = new Map();

// ------------------------------
// Connection status
// ------------------------------

function setStatus(message, state = "") {
  statusEl.textContent = message;
  statusEl.dataset.state = state;
}

// ------------------------------
// Display chat messages
// ------------------------------

function addMessage({ sender, text, sentAt }) {
  const emptyState = messagesEl.querySelector(".empty-state");

  if (emptyState) {
    emptyState.remove();
  }

  const item = document.createElement("article");
  item.className = "message";

  const meta = document.createElement("div");
  meta.className = "message-meta";

  const name = document.createElement("strong");
  name.textContent = sender || "Guest";

  const time = document.createElement("time");
  const date = sentAt ? new Date(sentAt) : new Date();

  time.textContent = date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });

  const body = document.createElement("p");
  body.textContent = text || "";

  meta.append(name, time);
  item.append(meta, body);

  messagesEl.append(item);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// ------------------------------
// Display system messages
// ------------------------------

function showSystemMessage(message) {
  const item = document.createElement("p");

  item.className = "system-message";
  item.textContent = message;

  messagesEl.append(item);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// ------------------------------
// Update typing indicator UI
// ------------------------------

function updateTypingIndicator() {
  const names = [...typingUsers.values()].map(user => user.sender);

  if (names.length === 0) {
    typingIndicator.textContent = "";
    return;
  }

  if (names.length === 1) {
    typingIndicator.textContent = `${names[0]} is typing...`;
  } else if (names.length === 2) {
    typingIndicator.textContent =
      `${names[0]} and ${names[1]} are typing...`;
  } else {
    typingIndicator.textContent = "Several people are typing...";
  }
}

// ------------------------------
// Remove a typing user
// ------------------------------

function removeTypingUser(senderId) {
  const user = typingUsers.get(senderId);

  if (user?.timer) {
    clearTimeout(user.timer);
  }

  typingUsers.delete(senderId);
  updateTypingIndicator();
}

// ------------------------------
// Send typing events
// ------------------------------

function sendTypingEvent(eventName) {
  if (!channel) return;

  try {
    channel.publish(eventName, {
      sender: currentUser,
      senderId: userId
    });
  } catch (error) {
    console.error("Typing event failed:", error);
  }
}

// ------------------------------
// Handle incoming typing events
// ------------------------------

function handleUserTyping(data) {
  if (!data || !data.senderId || !data.sender) return;

  // Ignore our own typing events
  if (data.senderId === userId) return;

  const existingUser = typingUsers.get(data.senderId);

  // Reset the previous timeout for this user
  if (existingUser?.timer) {
    clearTimeout(existingUser.timer);
  }

  // Remove the indicator if no refresh event arrives
  const timer = setTimeout(() => {
    removeTypingUser(data.senderId);
  }, 4000);

  typingUsers.set(data.senderId, {
    sender: data.sender,
    timer
  });

  updateTypingIndicator();
}

// ------------------------------
// Handle incoming stop typing events
// ------------------------------

function handleUserStoppedTyping(data) {
  if (!data || !data.senderId) return;

  // Ignore our own events
  if (data.senderId === userId) return;

  removeTypingUser(data.senderId);
}

// ------------------------------
// Join chat room
// ------------------------------

joinForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!apiKey || !clusterId) {
    setStatus("Add your API details in .env", "error");

    showSystemMessage(
      "Missing PieSocket configuration. Copy .env.example to .env and add your cluster ID and API key."
    );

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

    // Listen for chat messages
    channel.listen("chat-message", (data) => {
      if (!data || typeof data.text !== "string") return;

      addMessage(data);
    });

    // Listen for typing events
    channel.listen("user-typing", handleUserTyping);

    // Listen for stop typing events
    channel.listen("user-stopped-typing", handleUserStoppedTyping);

    // Reset the chat interface
    messagesEl.replaceChildren();
    typingUsers.clear();
    updateTypingIndicator();

    showSystemMessage(
      `You joined #${currentRoom}. Share this room name with another person.`
    );

    // Enable chat controls
    messageInput.disabled = false;
    sendButton.disabled = false;

    usernameInput.disabled = true;
    roomInput.disabled = true;

    joinButton.textContent = "Joined";

    setStatus("Connected", "connected");

  } catch (error) {
    console.error("PieSocket connection failed:", error);

    setStatus("Connection failed", "error");

    showSystemMessage(
      "Could not join the room. Check your PieSocket cluster ID, API key, and network connection, then refresh."
    );

    joinButton.disabled = false;
  }
});

// ------------------------------
// Detect when the current user types
// ------------------------------

messageInput.addEventListener("input", () => {
  if (!channel) return;

  const hasText = messageInput.value.trim().length > 0;

  if (hasText) {
    // Start a typing session
    if (!isTyping) {
      isTyping = true;
      sendTypingEvent("user-typing");
    }

    // Clear the previous heartbeat
    clearInterval(typingHeartbeatInterval);

    // Keep refreshing the other user's typing indicator
    typingHeartbeatInterval = setInterval(() => {
      sendTypingEvent("user-typing");
    }, 2000);

    // Reset the inactivity timer
    clearTimeout(typingInactivityTimeout);

    // Stop typing after 1.5 seconds without input
    typingInactivityTimeout = setTimeout(() => {
      stopTyping();
    }, 1500);

  } else {
    stopTyping();
  }
});

// ------------------------------
// Stop typing
// ------------------------------

function stopTyping() {
  clearInterval(typingHeartbeatInterval);
  clearTimeout(typingInactivityTimeout);

  typingHeartbeatInterval = null;
  typingInactivityTimeout = null;

  if (!isTyping) return;

  isTyping = false;

  sendTypingEvent("user-stopped-typing");
}

// Stop typing when the user leaves the message box
messageInput.addEventListener("blur", stopTyping);

// ------------------------------
// Send chat message
// ------------------------------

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
    // Stop the typing indicator before sending
    stopTyping();

    channel.publish("chat-message", payload);

    messageInput.value = "";
    messageInput.focus();

  } catch (error) {
    console.error("Message publish failed:", error);

    showSystemMessage(
      "Message could not be sent. Check the browser console for details."
    );
  }
});
