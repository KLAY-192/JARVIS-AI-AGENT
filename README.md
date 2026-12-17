# J.A.R.V.I.S AI AGENT

A futuristic personal assistant for Windows and Android. The UI is React, the Windows desktop shell is Electron, and the AI service is Python/FastAPI.

## Current AI integration

- Groq Chat Completions API (API key stays in the local Python backend, never in the frontend bundle).
- Optional local Ollama provider.
- Default Groq model: `llama-3.3-70b-versatile`.
- Default backend address: `http://127.0.0.1:8765`.

## Run the AI backend on Windows

1. Install Python 3.
2. Double-click `START-JARVIS-BACKEND.bat`.
3. On first run, it creates `backend/.env` and opens it.
4. Put your Groq key after `GROQ_API_KEY=` and save the file. Do not share the key or commit `backend/.env`.
5. Run `START-JARVIS-BACKEND.bat` again.
6. Confirm `http://127.0.0.1:8765/api/status` reports `configured: true`.

Groq uses the official chat-completions endpoint. See [Groq API reference](https://console.groq.com/docs/api-reference).

## Run the app

Install Node.js, then from the repository folder:

```powershell
npm install
npm run desktop:dev
```

For Android, build/sync with the existing Capacitor configuration. To connect an Android device to the laptop backend, configure `VITE_JARVIS_API_URL` to the private backend URL before building. Keep the backend private; use Tailscale Serve for remote access and do not port-forward the backend or Ollama ports.

## Switch to local Ollama

Edit `backend/.env`:

```env
JARVIS_PROVIDER=ollama
OLLAMA_MODEL=qwen3.5:0.8b
```

Restart the backend. Ollama must be running on the laptop.

## Security notes

- Never put `GROQ_API_KEY` in React/Vite environment variables, source files, Android assets, or GitHub.
- `backend/.env` is ignored by Git.
- The backend binds to `127.0.0.1` by default. Do not expose it directly to the public internet.
- Groq requests require an internet connection. Ollama requests run on the laptop.

## Product direction

- Minimal dark interface with a luminous J.A.R.V.I.S core and chat.
- Text and voice input.
- Consent-based Windows app launching.
- Android companion and private remote access are still being completed and must be tested on-device before being called ready.
