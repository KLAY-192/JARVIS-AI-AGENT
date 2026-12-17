import os
from pathlib import Path
from typing import Literal

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")

app = FastAPI(title="J.A.R.V.I.S AI", version="0.3.0")
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^https://[a-zA-Z0-9.-]+\\.ts\\.net$",
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "capacitor://localhost",
        "https://localhost",
        "http://localhost",
        "file://",
        "null",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)

class Message(BaseModel):
    role: Literal["user", "assistant", "system"]
    content: str = Field(min_length=1, max_length=12000)

class ChatRequest(BaseModel):
    messages: list[Message] = Field(min_length=1, max_length=30)

@app.get("/api/status")
async def status():
    provider = os.getenv("JARVIS_PROVIDER", "groq").lower()
    configured = bool(os.getenv("GROQ_API_KEY")) if provider == "groq" else True
    return {
        "ok": True,
        "provider": provider,
        "configured": configured,
        "model": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"),
    }

@app.post("/api/chat")
async def chat(request: ChatRequest):
    provider = os.getenv("JARVIS_PROVIDER", "groq").lower()
    messages = [
        {"role": m.role, "content": m.content}
        for m in request.messages
    ]
    if not any(m["role"] == "user" for m in messages):
        raise HTTPException(status_code=400, detail="أرسل رسالة أولاً.")

    if provider == "groq":
        api_key = os.getenv("GROQ_API_KEY", "").strip()
        if not api_key or api_key == "ضع_مفتاحك_هنا":
            raise HTTPException(status_code=503, detail="أضف مفتاح Groq في ملف backend/.env أولاً.")
        model = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
        try:
            async with httpx.AsyncClient(timeout=90) as client:
                response = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    json={
                        "model": model,
                        "messages": [
                            {"role": "system", "content": "You are J.A.R.V.I.S, a precise and helpful personal AI assistant. Reply in the same language as the user, especially natural Arabic when the user writes Arabic. Be honest about limitations."},
                            *messages,
                        ],
                        "temperature": 0.7,
                        "max_completion_tokens": 1200,
                    },
                )
            if response.status_code >= 400:
                raise HTTPException(status_code=502, detail=f"Groq رفض الطلب (HTTP {response.status_code}). تحقق من النموذج والمفتاح وحدود الحساب.")
            data = response.json()
            answer = data["choices"][0]["message"]["content"]
            return {"reply": answer, "provider": "groq", "model": data.get("model", model)}
        except httpx.TimeoutException:
            raise HTTPException(status_code=504, detail="انتهت مهلة الاتصال بـ Groq. حاول مرة أخرى.")
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(status_code=502, detail="تعذر الاتصال بخدمة Groq. تحقق من الإنترنت وإعدادات المفتاح.")

    if provider == "ollama":
        model = os.getenv("OLLAMA_MODEL", "qwen3.5:0.8b")
        try:
            async with httpx.AsyncClient(timeout=180) as client:
                response = await client.post(
                    "http://127.0.0.1:11434/api/chat",
                    json={
                        "model": model,
                        "messages": [
                            {"role": "system", "content": "You are J.A.R.V.I.S, a precise and helpful personal AI assistant. Reply in the user's language, especially Arabic."},
                            *messages,
                        ],
                        "stream": False,
                    },
                )
            response.raise_for_status()
            answer = response.json().get("message", {}).get("content", "")
            return {"reply": answer, "provider": "ollama", "model": model}
        except Exception:
            raise HTTPException(status_code=503, detail="تعذر الاتصال بـ Ollama. تأكد أن Ollama يعمل وأن النموذج مثبت.")

    raise HTTPException(status_code=400, detail="JARVIS_PROVIDER يجب أن يكون groq أو ollama.")
