# Realtime Chat with PieSocket

A small browser-based realtime chat room built with Vite, JavaScript, and the official `piesocket-js` client SDK.

## Requirements

- Node.js 18 or newer
- npm
- A PieSocket account (a demo cluster is available for trying the quick start)

## 1. Clone the project

```bash
git clone https://github.com/YOUR_GITHUB_USERNAME/piesocket-realtime-chat.git
cd piesocket-realtime-chat
```

Replace `YOUR_GITHUB_USERNAME` with the GitHub account that hosts this repository.

## 2. Install dependencies

```bash
npm install
```

## 3. Configure PieSocket

Copy `.env.example` to a new file named `.env` in the project root.

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

On macOS/Linux:

```bash
cp .env.example .env
```

Open `.env` and set your PieSocket cluster ID and API key:

```env
VITE_PIESOCKET_CLUSTER_ID=YOUR_CLUSTER_ID
VITE_PIESOCKET_API_KEY=YOUR_API_KEY
```

You can find these values in your PieSocket cluster dashboard. For a quick test, PieSocket's getting-started guide also documents its demo cluster.

> The browser API key is intended for client-side use. Never put your PieSocket API secret in frontend code or commit a real `.env` file to GitHub.

## 4. Start the development server

```bash
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

## 5. Test realtime messaging

1. Open the app in two browser tabs or windows.
2. Enter a different display name in each tab.
3. Enter the same room name in both tabs (for example, `general`).
4. Join the room in both tabs.
5. Send a message from one tab. It should appear in the other tab.

## How it works

- Both browser clients create a PieSocket client and subscribe to the same channel.
- Each client listens for the `chat-message` event.
- When someone sends a message, the app publishes that event to the channel.
- PieSocket distributes the event to clients subscribed to that channel.

This is a learning demo. It does not include user authentication, message persistence, moderation, or end-to-end encryption. Do not use it as-is for a production chat service.

## Troubleshooting

- Check that the cluster ID and API key are correct.
- Confirm that both browser tabs use exactly the same room name.
- Check the browser developer console for connection errors.
- Make sure client-to-client publishing is enabled for your PieSocket cluster.
- Do not share your API secret or commit `.env`.

## References

- [PieSocket Getting Started](https://piehost.com/docs/3.0/piesocket-getting-started)
- [PieSocket JavaScript SDK](https://github.com/piesocket/piesocket-js)

## License

MIT
