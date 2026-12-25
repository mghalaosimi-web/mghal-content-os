import os
import hmac
from fastapi import FastAPI, File, Header, HTTPException, Response, UploadFile
from pydantic import BaseModel, Field
from video_studio import build_reel_mp4, process_uploaded_video_to_reel

app = FastAPI(title="M.GH.AL Python Media & Video Worker", version="1.0.0")


def _verify_secret(x_worker_secret: str | None) -> None:
    expected = os.getenv("PYTHON_MEDIA_WORKER_SECRET", "").strip()
    if not expected:
        return
    if not x_worker_secret or not hmac.compare_digest(x_worker_secret.strip(), expected):
        raise HTTPException(status_code=401, detail="Unauthorized worker request")


class RenderReelRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    script: str = Field(..., min_length=10, max_length=1200)
    voice: str = Field(default="ar-YE-SalehNeural")
    watermark: str = Field(default="M.GH.AL", max_length=40)
    durationSeconds: int = Field(default=15, ge=5, le=60)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "engine": "moviepy + pillow + edge-tts + arabic-reshaper",
    }


@app.post("/render-reel")
def render_reel(payload: RenderReelRequest, x_worker_secret: str | None = Header(default=None)):
    _verify_secret(x_worker_secret)
    mp4_bytes = build_reel_mp4(
        title=payload.title,
        script=payload.script,
        voice=payload.voice,
        watermark=payload.watermark,
        duration_seconds=payload.durationSeconds,
    )
    return Response(content=mp4_bytes, media_type="video/mp4")


@app.post("/process-video")
async def process_video(
    file: UploadFile = File(...),
    watermark: str = "M.GH.AL",
    x_worker_secret: str | None = Header(default=None),
):
    _verify_secret(x_worker_secret)
    raw = await file.read()
    if not raw or len(raw) > 50 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Video file must be between 1 byte and 50MB")
    mp4_bytes = process_uploaded_video_to_reel(raw, watermark=watermark)
    return Response(content=mp4_bytes, media_type="video/mp4")
