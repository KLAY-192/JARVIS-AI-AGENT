# J.A.R.V.I.S AI AGENT

A personal assistant for Windows and Android. The UI is React, the Windows desktop shell is Electron, and the AI service is Python/FastAPI.

## AI engine: FreeLLMAPI

J.A.R.V.I.S uses **FreeLLMAPI as its single AI gateway**. It does not call Groq, Gemini, OpenRouter, or Ollama directly. FreeLLMAPI manages its configured providers, model catalog, routing, and fallback pool; J.A.R.V.I.S sends chat requests to its OpenAI-compatible API.

- FreeLLMAPI desktop base URL: `http://127.0.0.1:31415/v1`
- Chat endpoint: `/chat/completions`
- Default model: `auto` (FreeLLMAPI chooses an available model)
- J.A.R.V.I.S backend: `http://127.0.0.1:8765`

## Configure FreeLLMAPI

1. Start the FreeLLMAPI desktop app.
2. Open its dashboard and go to **Keys**.
3. Copy the Unified API Key. Do not share it or commit it to GitHub.
4. Make sure at least one provider key/model is configured in FreeLLMAPI and test a request in its Playground.

The FreeLLMAPI API uses Bearer authentication and the OpenAI-compatible `POST /v1/chat/completions` endpoint.

## Run the J.A.R.V.I.S backend on Windows

1. Install Python 3.
2. Double-click `START-JARVIS-BACKEND.bat`.
3. On first run, it creates `backend/.env` and opens it.
4. Paste the FreeLLMAPI Unified API Key after `FREELLMAPI_API_KEY=`.
5. Keep `FREELLMAPI_BASE_URL=http://127.0.0.1:31415/v1` and `FREELLMAPI_MODEL=auto` unless you intentionally use another local endpoint or model.
6. Save the file and run `START-JARVIS-BACKEND.bat` again.
7. Confirm `http://127.0.0.1:8765/api/status` reports `configured: true`.

The backend binds to `127.0.0.1` and keeps the FreeLLMAPI key server-side. It does not expose the key to React, Electron renderer code, or Android assets.

## Run the app

Install Node.js, then from the repository folder:

```powershell
npm install
npm run desktop:dev
```

For Android, build/sync with the existing Capacitor configuration. To connect an Android device to the laptop backend, configure `VITE_JARVIS_API_URL` to the laptop's private backend URL before building. Keep the backend private; use a private network tunnel for remote access and do not port-forward the backend or FreeLLMAPI ports.

## Security notes

- Never put `FREELLMAPI_API_KEY` in React/Vite environment variables, source files, Android assets, or GitHub.
- `backend/.env` is ignored by Git.
- The backend binds to `127.0.0.1` by default. Do not expose it directly to the public internet.
- FreeLLMAPI manages upstream provider keys and routing. J.A.R.V.I.S only needs its Unified API Key.

## Product direction

- Minimal dark interface with a luminous J.A.R.V.I.S core and chat.
- Text and voice input.
- Consent-based Windows app launching.
- Android companion and private remote access are still being completed and must be tested on-device before being called ready.
