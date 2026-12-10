# Winter AI Web

Winter AI Web is an AI chat application built with React, TypeScript, and Node.js. It uses NVIDIA NIM to run large language model (LLM) inference and streams generated responses back to the browser. Conversations and drafts are saved locally with IndexedDB.

## Features

- **Streaming chat** with controls to stop generation and retry failed responses.
- **Conversation management** with search, rename, delete, and Markdown export.
- **Rich responses** with Markdown rendering, syntax-highlighted code blocks, and copy controls.
- **Local browser storage** for conversations and drafts, separate from the Winter AI desktop app.
- **Mock mode** for trying the interface and testing the chat flow without an NVIDIA API key.
- **Model configuration** managed on the server, with the active model displayed in Settings.

## AI and machine learning

Winter AI Web applies AI and machine learning through **LLM inference**. NVIDIA NIM runs a pretrained deep learning model, and Winter AI Web handles the application layer around it. The application prepares the conversation context, checks model availability, sends the inference request, and streams the model’s answer into the chat interface.

The server sends the current question and a bounded set of recent, complete user–assistant turns. This gives the model context for follow-up questions while limiting the amount of conversation data included in each request.

## Architecture

```mermaid
flowchart LR
    UI["React chat interface"] <-->|Conversations and drafts| DB[("Browser IndexedDB")]
    UI -->|JSON chat request| API["Server-side chat API"]
    API -->|Model lookup and inference request| NIM["NVIDIA NIM"]
    NIM -->|Generated text| API
    API -->|Streamed response| UI
```

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React, TypeScript, CSS | Chat interface, conversation controls, and streamed response rendering |
| Browser storage | IndexedDB | Stores conversations and drafts in the current browser profile |
| API | TypeScript, Web Streams | Validates requests, selects recent context, and streams answer text |
| Inference | NVIDIA NIM | Checks model availability and generates responses with the configured LLM |
| Build and runtime | esbuild, Node.js 24 LTS | Bundles the frontend and server and runs the local application |

`GET /api/status` provides the configured model and mock-mode status. `POST /api/chat` accepts the conversation context and returns newline-delimited JSON events as the response arrives.

## Quick start on Windows

1. Install **Node.js 24 LTS** and extract the Winter AI Web ZIP.
2. Copy the clean `.env.example` to `.env` in the same folder as `Start-Winter-AI.cmd`.
3. Leave `WINTER_MOCK=1` to try the app with local demo responses.
4. Double-click `Start-Winter-AI.cmd`. If the browser does not open automatically, visit [http://127.0.0.1:8788](http://127.0.0.1:8788).

Keep the terminal open while you use the app. The prebuilt ZIP can run without `npm install`. If you downloaded the source and `dist/server/index.js` is missing, build the project first.

### Enable live NVIDIA inference

Update `.env`, then restart the app:

```dotenv
NVIDIA_API_KEY=your_nvidia_api_key_here
NVIDIA_MODEL=nvidia/nemotron-3.5-lightning-30b-a3b
WINTER_MOCK=0
```

| Variable | Purpose |
| --- | --- |
| `NVIDIA_API_KEY` | Server-side credential for live NVIDIA NIM requests |
| `NVIDIA_MODEL` | Model ID to look up in the NVIDIA catalog and use for chat generation |
| `WINTER_MOCK` | `1` enables the local demo. `0` enables live inference. |
| `PORT` | Optional local server port. The default is `8788`. |

On Windows, the local server can also read the Winter AI desktop configuration from `%APPDATA%\Winter AI\.env`. Variables already set in the terminal take precedence.

## Build and test from source

Run these commands from the folder containing `package.json`:

```sh
npm ci
npm run build
npm test
npm start
```

Use `npm run dev` to rebuild and start the local server in one command. The tests cover request validation, private-site access checks, mock responses, NVIDIA error handling, and streaming.

## Project structure

```text
WinterAI-Web/
├── assets/                 Application icon and artwork
├── scripts/build.mjs       Bundles the frontend and server
├── server/
│   ├── api.ts              Chat and status endpoints
│   ├── local.mjs           Local Node.js HTTP server
│   ├── nim.ts              Context selection and NVIDIA stream parsing
│   └── worker.ts           Request handler for the app and API
├── src/
│   ├── App.tsx             Chat interface and conversation controls
│   ├── browser.ts          IndexedDB storage and chat client
│   ├── Markdown.tsx        Markdown rendering and copy controls
│   └── style.css           Application styles
├── .env.example            Environment variable template
├── Start-Winter-AI.cmd     Windows launcher
└── tests.mjs               Automated tests
```

## Privacy and deployment

Conversations and drafts belong to the current browser profile and site address. Switching profiles, changing the local port, or opening the hosted app can show a different conversation list. Clearing site data removes the local history. Use **Export Markdown** to save a copy of an important conversation.

In live mode, the server sends your current message and recent conversation context to NVIDIA for inference. Keep your API key in `.env` for local use and in a runtime secret for deployment.

For a Sites deployment, keep the audience **owner-private**. The hosted API uses the identity supplied by private Sites hosting and requires same-origin JSON chat requests. Configure `NVIDIA_API_KEY` as a runtime secret and `NVIDIA_MODEL` as a runtime setting, then redeploy after changing either value.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The app shows **Mock mode** | Set `WINTER_MOCK=0` in `.env` and restart. Check for a terminal variable that overrides the file. |
| The server asks for an API key | Add `NVIDIA_API_KEY` to `.env` beside the launcher, then restart. |
| The configured model is missing from the catalog | Confirm the exact model ID is available to your NVIDIA account and update `NVIDIA_MODEL`. |
| Port `8788` is already in use | Run `node server/local.mjs --port 8789` and open `http://127.0.0.1:8789`. |
| The server cannot find `dist/server/index.js` | Run `npm ci` and `npm run build` from the project folder. |
| Previous chats appear to be missing | Check that you’re using the same browser profile and app address, including the port. |

## License and security

See [LICENSE](LICENSE) for usage terms and [SECURITY.md](SECURITY.md) for vulnerability reporting and credential handling.
