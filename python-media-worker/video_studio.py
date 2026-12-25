"""
M.GH.AL Content Studio — Python Ready-Made Video & Reels Engine (v2)
100% Free Stack:
- Pillow + arabic-reshaper + python-bidi (crisp RTL Arabic typography + Auto-Captions)
- edge-tts (unlimited free Arabic neural voiceover: ar-YE-SalehNeural / ar-SA-HamedNeural)
- Pexels / Pixabay Free Stock B-Roll API (optional vertical 9:16 background videos)
- moviepy (MP4 H.264/AAC composition, Auto-Captions overlay, watermark)
"""

import asyncio
import os
import tempfile
import textwrap
from pathlib import Path
from typing import Optional

import arabic_reshaper
import edge_tts
import httpx
from bidi.algorithm import get_display
from moviepy import AudioFileClip, CompositeVideoClip, ImageClip, VideoFileClip
from PIL import Image, ImageDraw, ImageFont

REEL_WIDTH = 1080
REEL_HEIGHT = 1920
BG_NAVY = (15, 28, 46)       # #0F1C2E Sovereign Navy
ACCENT_GOLD = (180, 138, 62) # #B48A3E Antique Gold
TEXT_WHITE = (255, 255, 255)
TEXT_MUTED = (226, 232, 240)


def _shape_arabic(text: str) -> str:
    reshaped = arabic_reshaper.reshape(text)
    return get_display(reshaped)


def _load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf",
        "/usr/share/fonts/truetype/noto/NotoNaskhArabic-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for candidate in candidates:
        if os.path.exists(candidate):
            return ImageFont.truetype(candidate, size=size)
    return ImageFont.load_default()


def fetch_free_broll_video(query: str) -> Optional[str]:
    """Fetch a free 9:16 vertical B-Roll MP4 from Pexels or Pixabay if API key is configured."""
    pexels_key = os.getenv("PEXELS_API_KEY", "").strip()
    if pexels_key:
        try:
            with httpx.Client(timeout=15.0) as client:
                r = client.get(
                    "https://api.pexels.com/videos/search",
                    params={"query": query or "business technology", "orientation": "portrait", "per_page": 3},
                    headers={"Authorization": pexels_key},
                )
                if r.status_code == 200:
                    videos = r.json().get("videos", [])
                    for v in videos:
                        for f in v.get("video_files", []):
                            if f.get("file_type") == "video/mp4" and f.get("link"):
                                vid_res = client.get(f["link"])
                                if vid_res.status_code == 200:
                                    tmp = tempfile.NamedTemporaryFile(suffix=".mp4", delete=False)
                                    tmp.write(vid_res.content)
                                    tmp.close()
                                    return tmp.name
        except Exception:
            pass

    pixabay_key = os.getenv("PIXABAY_API_KEY", "").strip()
    if pixabay_key:
        try:
            with httpx.Client(timeout=15.0) as client:
                r = client.get(
                    "https://pixabay.com/api/videos/",
                    params={"key": pixabay_key, "q": query or "office", "per_page": 3},
                )
                if r.status_code == 200:
                    hits = r.json().get("hits", [])
                    for h in hits:
                        url = (h.get("videos", {}).get("medium") or {}).get("url")
                        if url:
                            vid_res = client.get(url)
                            if vid_res.status_code == 200:
                                tmp = tempfile.NamedTemporaryFile(suffix=".mp4", delete=False)
                                tmp.write(vid_res.content)
                                tmp.close()
                                return tmp.name
        except Exception:
            pass

    return None


def render_caption_banner(text: str) -> str:
    """Render a crisp semi-transparent Arabic Auto-Caption pill PNG for Reels/TikTok."""
    img = Image.new("RGBA", (REEL_WIDTH - 120, 170), (15, 28, 46, 215))
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, REEL_WIDTH - 120, 6], fill=(180, 138, 62, 255))
    font = _load_font(48)
    lines = textwrap.wrap(text.strip(), width=28)[:2]
    y = 32
    for line in lines:
        shaped = _shape_arabic(line)
        bbox = draw.textbbox((0, 0), shaped, font=font)
        w = bbox[2] - bbox[0]
        draw.text((((REEL_WIDTH - 120) - w) / 2, y), shaped, font=font, fill=(255, 255, 255, 255))
        y += 64

    tmp = tempfile.NamedTemporaryFile(suffix=".png", delete=False)
    img.save(tmp.name, format="PNG")
    return tmp.name


def render_executive_frame(title: str, script: str, watermark: str = "M.GH.AL") -> str:
    """Render an institutional 1080x1920 Arabic executive frame using Pillow."""
    img = Image.new("RGB", (REEL_WIDTH, REEL_HEIGHT), BG_NAVY)
    draw = ImageDraw.Draw(img)

    draw.rectangle([80, 140, REEL_WIDTH - 80, 148], fill=ACCENT_GOLD)
    draw.rectangle([80, REEL_HEIGHT - 160, REEL_WIDTH - 80, REEL_HEIGHT - 152], fill=ACCENT_GOLD)

    title_font = _load_font(68)
    body_font = _load_font(44)
    brand_font = _load_font(36)

    y = 260
    for line in textwrap.wrap(title.strip(), width=24)[:4]:
        shaped = _shape_arabic(line)
        bbox = draw.textbbox((0, 0), shaped, font=title_font)
        w = bbox[2] - bbox[0]
        draw.text(((REEL_WIDTH - w) / 2, y), shaped, font=title_font, fill=TEXT_WHITE)
        y += 96

    y += 50
    for line in textwrap.wrap(script.strip(), width=34)[:6]:
        shaped = _shape_arabic(line)
        bbox = draw.textbbox((0, 0), shaped, font=body_font)
        w = bbox[2] - bbox[0]
        draw.text(((REEL_WIDTH - w) / 2, y), shaped, font=body_font, fill=TEXT_MUTED)
        y += 70

    wm_text = _shape_arabic(f"{watermark}  |  Content Studio")
    bbox = draw.textbbox((0, 0), wm_text, font=brand_font)
    w = bbox[2] - bbox[0]
    draw.text(((REEL_WIDTH - w) / 2, REEL_HEIGHT - 125), wm_text, font=brand_font, fill=ACCENT_GOLD)

    tmp = tempfile.NamedTemporaryFile(suffix=".png", delete=False)
    img.save(tmp.name, format="PNG")
    return tmp.name


async def synthesize_arabic_voice(script: str, voice: str = "ar-YE-SalehNeural") -> str:
    """Generate free Arabic neural voiceover MP3 using edge-tts."""
    tmp = tempfile.NamedTemporaryFile(suffix=".mp3", delete=False)
    tmp.close()
    communicate = edge_tts.Communicate(text=script, voice=voice)
    await communicate.save(tmp.name)
    return tmp.name


def build_reel_mp4(
    title: str,
    script: str,
    voice: str = "ar-YE-SalehNeural",
    watermark: str = "M.GH.AL",
    duration_seconds: int = 15,
    broll_query: Optional[str] = None,
) -> bytes:
    """Create a complete 1080x1920 MP4 Reel with Arabic voiceover, optional free B-Roll, and synced Auto-Captions."""
    temp_files: list[str] = []
    out_path = tempfile.NamedTemporaryFile(suffix=".mp4", delete=False).name
    temp_files.append(out_path)

    try:
        audio_path: Optional[str] = None
        try:
            audio_path = asyncio.run(synthesize_arabic_voice(script=script, voice=voice))
            temp_files.append(audio_path)
        except Exception:
            audio_path = None

        audio_clip = None
        if audio_path and os.path.exists(audio_path) and os.path.getsize(audio_path) > 0:
            audio_clip = AudioFileClip(audio_path)
            target_duration = max(5.0, min(60.0, float(audio_clip.duration) + 0.6))
        else:
            target_duration = float(duration_seconds)

        # Try free B-Roll background if Pexels/Pixabay key is set; fallback to official executive frame
        broll_path = fetch_free_broll_video(broll_query or title) if broll_query else None
        if broll_path:
            temp_files.append(broll_path)
            base_clip = VideoFileClip(broll_path).resized((REEL_WIDTH, REEL_HEIGHT))
            if base_clip.duration and base_clip.duration > target_duration:
                base_clip = base_clip.subclipped(0, target_duration)
            else:
                base_clip = base_clip.with_duration(target_duration)
        else:
            frame_path = render_executive_frame(title=title, script=script, watermark=watermark)
            temp_files.append(frame_path)
            base_clip = ImageClip(frame_path).with_duration(target_duration)

        # Build synced Arabic Auto-Caption overlays
        words = script.strip().split()
        chunks = [" ".join(words[i : i + 6]) for i in range(0, len(words), 6) if words[i : i + 6]]
        overlay_clips = [base_clip]
        if chunks:
            chunk_dur = target_duration / len(chunks)
            for idx, chunk in enumerate(chunks):
                cap_path = render_caption_banner(chunk)
                temp_files.append(cap_path)
                cap_clip = (
                    ImageClip(cap_path)
                    .with_start(idx * chunk_dur)
                    .with_duration(chunk_dur)
                    .with_position(("center", REEL_HEIGHT - 380))
                )
                overlay_clips.append(cap_clip)

        final_clip = CompositeVideoClip(overlay_clips, size=(REEL_WIDTH, REEL_HEIGHT)).with_duration(target_duration)
        if audio_clip is not None:
            final_clip = final_clip.with_audio(audio_clip)

        final_clip.write_videofile(
            out_path,
            fps=24,
            codec="libx264",
            audio_codec="aac",
            logger=None,
        )
        final_clip.close()
        return Path(out_path).read_bytes()
    finally:
        for p in temp_files:
            if p and os.path.exists(p):
                try:
                    os.remove(p)
                except OSError:
                    pass


def process_uploaded_video_to_reel(input_bytes: bytes, watermark: str = "M.GH.AL") -> bytes:
    """Normalize any uploaded video into a clean H.264/AAC MP4 with official M.GH.AL watermark."""
    in_path = tempfile.NamedTemporaryFile(suffix=".mp4", delete=False).name
    out_path = tempfile.NamedTemporaryFile(suffix=".mp4", delete=False).name
    wm_path = tempfile.NamedTemporaryFile(suffix=".png", delete=False).name

    try:
        Path(in_path).write_bytes(input_bytes)
        clip = VideoFileClip(in_path)
        if clip.duration and clip.duration > 60:
            clip = clip.subclipped(0, 60)

        badge = Image.new("RGBA", (360, 72), (15, 28, 46, 185))
        draw = ImageDraw.Draw(badge)
        font = _load_font(30)
        draw.text((28, 18), watermark, font=font, fill=(180, 138, 62, 255))
        badge.save(wm_path, format="PNG")

        wm_clip = (
            ImageClip(wm_path)
            .with_duration(clip.duration or 10)
            .with_position(("right", "top"))
        )
        final_clip = CompositeVideoClip([clip, wm_clip])
        final_clip.write_videofile(
            out_path,
            fps=24,
            codec="libx264",
            audio_codec="aac",
            logger=None,
        )
        final_clip.close()
        clip.close()
        return Path(out_path).read_bytes()
    finally:
        for p in (in_path, out_path, wm_path):
            if p and os.path.exists(p):
                try:
                    os.remove(p)
                except OSError:
                    pass
