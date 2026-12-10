# Winter AI Web
Open the owner-private hosted site to chat. Conversations and drafts stay in this browser's IndexedDB. The server checks the NVIDIA model catalog and sends the current question and recent complete turns to the hosted chat endpoint. Settings displays the configured model. The server keeps the key out of the client. Browser storage is separate from the desktop app.

## Run on Windows
Extract the ZIP and install Node.js 24 LTS. Double-click Start-Winter-AI.cmd. The prebuilt app opens at http://127.0.0.1:8788. Keep its terminal open while chatting. The launcher uses the .env file beside it or the existing Winter AI desktop configuration in %APPDATA%/Winter AI/.env. Shell environment values take precedence. To configure separately, copy .env.example to .env and enter your replacement NVIDIA credentials there. A private key never belongs in source control. Set WINTER_MOCK=1 for a labeled local demo.

## Build and test
Run npm ci, npm run build, and npm test. Node 24 can run the prebuilt local server without npm installation. The hosted handler uses verified identity from private Sites hosting and requires a same-origin JSON POST. Leave the hosting audience owner-private. Configure NVIDIA_API_KEY as a runtime secret and NVIDIA_MODEL as a runtime setting. Redeploy after changing either. No credentials are included in the archive.
