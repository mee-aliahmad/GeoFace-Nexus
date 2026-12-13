from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/app/core/config.py -> backend/
BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Application settings, loaded from backend/.env (see .env.example)."""

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    PROJECT_NAME: str = "GeoFace Nexus API"
    VERSION: str = "0.1.0"

    # Required — no default, so a missing value fails loudly at startup instead
    # of silently falling back to some other database.
    DATABASE_URL: str

    # Required. No default on purpose: a hardcoded fallback secret would let
    # anyone mint valid tokens for a deployment that forgot to set it.
    JWT_SECRET: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 12

    # Comma-separated; the Vite dev server runs on 5173 by default.
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # ─── Scheduling ────────────────────────────────────────────────────
    # Shift date/time columns are naive wall-clock values, so comparing them
    # against a UTC "now" would be wrong by the offset. Everything schedule
    # related is interpreted in this zone.
    APP_TIMEZONE: str = "Asia/Karachi"
    # A shift counts as active this many minutes before its start time, so an
    # employee arriving early can check in.
    SHIFT_ACTIVE_GRACE_MINUTES: int = 5

    # ─── Verification ──────────────────────────────────────────────────
    # uniface | stub | deepface | onnx — see app/services/face/__init__.py.
    # `stub` verifies nobody and exists for tests and local development.
    FACE_ENGINE: str = "stub"
    # Cosine DISTANCE, so lower is stricter. 0.40 is the conventional ArcFace
    # operating point; doc §8 specified no threshold, so this is the documented
    # default rather than an implicit one.
    FACE_MATCH_THRESHOLD: float = 0.40
    # Minimum MiniFASNet confidence for a frame to count as a live face.
    # Raising it rejects more borderline frames — stricter against a printed
    # photo or a screen, at the cost of more retries for genuine employees.
    SPOOF_THRESHOLD: float = 0.55
    # Below this detector confidence the frame is treated as having no face at
    # all, rather than embedding a poor crop and risking a false match.
    FACE_DETECTOR_CONFIDENCE: float = 0.60
    # Which UniFace models to load.
    FACE_DETECTOR: str = "retinaface"
    FACE_RECOGNIZER: str = "arcface"
    # Square input the detector resizes every frame to. Detection is the most
    # expensive per-frame stage of a liveness burst (measured on this machine:
    # ~97ms at 640, ~44ms at 480, ~21ms at 320 per frame). The phone sends
    # 480px-wide frames, so 640 upscales them; 480 is the natural size. Kept at
    # 640 until verified against real captures — smaller inputs can miss small
    # or distant faces.
    FACE_DETECTOR_INPUT_SIZE: int = 640
    # Reject a check-in whose device clock is further than this from the
    # server's — guards replayed or back-dated frames (doc §9 anti-tamper).
    MAX_CLOCK_SKEW_SECONDS: int = 300

    # ─── Challenge-response liveness (app/services/liveness.py) ────────
    # Where per-frame head pose comes from. Chosen explicitly and logged at
    # startup; never switched at runtime.
    #   headpose   uniface's 6DRepNet head-pose model (degrees). Recommended.
    #   landmarks  ratios from the detector's 5 landmarks. No extra model.
    POSE_SOURCE: str = "headpose"
    # uniface HeadPoseWeights: resnet18 | resnet34 | resnet50 | mobilenet_v2 |
    # mobilenet_v3_small | mobilenet_v3_large.
    HEADPOSE_MODEL: str = "resnet18"

    CHALLENGE_STEP_COUNT: int = 2          # 2 or 3 distinct movements
    CHALLENGE_TTL_SECONDS: int = 60
    CHALLENGE_MIN_INTERVAL_SECONDS: int = 3  # per user; faster requests get 429
    CHALLENGE_MIN_FRAMES: int = 12
    CHALLENGE_MAX_FRAMES: int = 50
    CHALLENGE_MAX_FRAME_BYTES: int = 1024 * 1024
    # Consecutive frames a movement must be held for, in RAW frames. With
    # POSE_FRAME_STRIDE > 1 this is converted to pose samples (see liveness.py).
    CHALLENGE_MIN_STEP_FRAMES: int = 2
    # Frontal frames required before the first movement (raw frames).
    CHALLENGE_MIN_FRONTAL_FRAMES: int = 2
    # Run pose on every Nth frame only, if pose turns out to be slow.
    POSE_FRAME_STRIDE: int = 1
    # MiniFASNet runs on this many of the most frontal frames; all must pass.
    CHALLENGE_ANTISPOOF_FRAMES: int = 3

    # Every threshold below is a STARTING VALUE — calibrate on real captures
    # with `python -m app.calibrate_pose` before relying on it.
    # headpose source, degrees:
    YAW_TURN_DEG: float = 20.0
    PITCH_UP_DEG: float = 15.0
    PITCH_DOWN_DEG: float = 15.0
    FRONTAL_MAX_DEG: float = 10.0
    # landmarks source, ratios (pitch is a delta from the user's own baseline):
    YAW_TURN_THRESHOLD: float = 0.25
    PITCH_DELTA_THRESHOLD: float = 0.12
    FRONTAL_YAW_MAX: float = 0.10
    FRONTAL_PITCH_MAX_DELTA: float = 0.05
    # A direction counts only if its normalised deviation is at least this many
    # times the other axis's — diagonal frames are ambiguous, not counted.
    POSE_DOMINANCE_RATIO: float = 1.5
    # Direction frames are identity-matched only while their normalised
    # deviation stays under this factor (ArcFace degrades at extreme pose).
    IDENTITY_MAX_POSE_FACTOR: float = 1.5
    # Continuity: largest bbox-centre move between consecutive frames, as a
    # fraction of face width, and the smallest allowed bbox-area ratio.
    CONTINUITY_MAX_CENTER_SHIFT: float = 0.5
    CONTINUITY_MIN_AREA_RATIO: float = 0.6

    # ─── Storage ───────────────────────────────────────────────────────
    # local | cloudinary | supabase. Local keeps everything on disk, which works
    # with no account but does not survive a redeploy.
    STORAGE_BACKEND: str = "local"
    STORAGE_LOCAL_DIR: str = "storage"

    CLOUDINARY_CLOUD_NAME: str | None = None
    CLOUDINARY_API_KEY: str | None = None
    CLOUDINARY_API_SECRET: str | None = None
    CLOUDINARY_FOLDER: str = "geoface-nexus"
    # authenticated | upload. Keep `authenticated`: these are photographs of
    # employees' faces, and an `upload` asset is readable by anyone who has or
    # guesses the URL. Only relax this if you understand that.
    CLOUDINARY_DELIVERY_TYPE: str = "authenticated"

    SUPABASE_URL: str | None = None
    SUPABASE_SERVICE_KEY: str | None = None
    SUPABASE_BUCKET_TEMPLATES: str = "face-templates"
    SUPABASE_BUCKET_EVIDENCE: str = "attendance-evidence"

    @field_validator("JWT_SECRET")
    @classmethod
    def _secret_long_enough(cls, v: str) -> str:
        # RFC 7518 §3.2: an HMAC key for SHA-256 should be at least 32 bytes.
        if len(v.encode()) < 32:
            raise ValueError(
                "JWT_SECRET must be at least 32 bytes. Generate one with: "
                "python -c \"import secrets; print(secrets.token_urlsafe(48))\""
            )
        return v

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Cached so the .env file is read once per process."""
    return Settings()
