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

app = FastAPI(title="J.A.R.V.I.S AI", version="0.4.0")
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


SYSTEM_PROMPT = (
    "You are J.A.R.V.I.S, a precise and helpful personal AI assistant. "
    "Reply in the same language as the user, especially natural Arabic when "
    "the user writes Arabic. Be honest about limitations."
)


def freellmapi_settings():
    base_url = os.getenv("FREELLMAPI_BASE_URL", "http://127.0.0.1:31415/v1").strip().rstrip("/")
    api_key = os.getenv("FREELLMAPI_API_KEY", "").strip()
    model = os.getenv("FREELLMAPI_MODEL", "auto").strip() or "auto"
    if not base_url.endswith("/v1"):
        base_url = f"{base_url}/v1"
    return base_url, api_key, model


@app.get("/api/status")
async def status():
    base_url, api_key, model = freellmapi_settings()
    return {
        "ok": True,
        "provider": "freellmapi",
        "configured": bool(api_key and api_key != "ضع_مفتاحك_هنا"),
        "model": model,
        "base_url": base_url,
    }


@app.post("/api/chat")
async def chat(request: ChatRequest):
    base_url, api_key, model = freellmapi_settings()
    if not api_key or api_key == "ضع_مفتاحك_هنا":
        raise HTTPException(
            status_code=503,
            detail="أضف Unified API Key الخاص بـ FreeLLMAPI في backend/.env.",
        )

    messages = [
        {"role": message.role, "content": message.content}
        for message in request.messages
    ]
    if not any(message["role"] == "user" for message in messages):
        raise HTTPException(status_code=400, detail="أرسل رسالة أولاً.")

    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(120.0, connect=10.0)) as client:
            response = await client.post(
                f"{base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": [
                        {"role": "system", "content": SYSTEM_PROMPT},
                        *messages,
                    ],
                    "temperature": 0.7,
                    "max_tokens": 1200,
                    "stream": False,
                },
            )

        if response.status_code in (401, 403):
            raise HTTPException(
                status_code=502,
                detail="FreeLLMAPI رفض مفتاح الدخول. تحقق من Unified API Key في لوحة FreeLLMAPI.",
            )
        if response.status_code == 404:
            raise HTTPException(
                status_code=502,
                detail="لم يتم العثور على endpoint. تحقق أن عنوان FreeLLMAPI ينتهي بـ /v1 وأن الخدمة تعمل.",
            )
        if response.status_code >= 400:
            raise HTTPException(
                status_code=502,
                detail=f"FreeLLMAPI أعاد خطأ HTTP {response.status_code}. تحقق من النماذج والحصص المتاحة.",
            )

        data = response.json()
        answer = data["choices"][0]["message"]["content"]
        if not isinstance(answer, str) or not answer.strip():
            raise ValueError("Empty model response")

        return {
            "reply": answer,
            "provider": "freellmapi",
            "model": data.get("model", model),
            "routed_via": response.headers.get("x-routed-via"),
            "fallback_attempts": response.headers.get("x-fallback-attempts"),
        }
    except HTTPException:
        raise
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="انتهت مهلة FreeLLMAPI. تحقق من تشغيله ومن اتصال مزوديه بالإنترنت.",
        )
    except httpx.ConnectError:
        raise HTTPException(
            status_code=503,
            detail="تعذر الاتصال بـ FreeLLMAPI على العنوان المحلي. شغّل FreeLLMAPI وتأكد من المنفذ.",
        )
    except (KeyError, IndexError, ValueError):
        raise HTTPException(
            status_code=502,
            detail="وصل رد غير متوقع من FreeLLMAPI. اختبر النموذج من لوحة التحكم أولاً.",
        )
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="حدث خطأ أثناء الاتصال بـ FreeLLMAPI.",
        )
