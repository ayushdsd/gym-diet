import logging
import os
import secrets

from dotenv import load_dotenv

# Only load .env in local development. On Render (or Railway), variables are set in the dashboard.
_ON_HOST = bool(os.getenv("RENDER") or os.getenv("RAILWAY_ENVIRONMENT"))
if os.path.exists(".env") and not _ON_HOST:
    load_dotenv()

logger = logging.getLogger(__name__)

# "production" unless explicitly told otherwise. Render and Railway always count as production.
ENVIRONMENT = os.getenv("ENVIRONMENT", "production").lower()
if _ON_HOST:
    ENVIRONMENT = "production"
IS_PRODUCTION = ENVIRONMENT not in ("development", "dev", "local", "test")

_INSECURE_SECRETS = {"", "change-this-secret", "secret", "changeme", "change-me"}


def _load_jwt_secret() -> str:
    secret = os.getenv("JWT_SECRET") or os.getenv("SECRET_KEY") or ""
    if secret in _INSECURE_SECRETS:
        if IS_PRODUCTION:
            raise RuntimeError(
                "JWT_SECRET is not set (or uses an insecure placeholder). "
                "Set a long random JWT_SECRET environment variable before starting the API. "
                "Generate one with: python -c \"import secrets; print(secrets.token_urlsafe(48))\""
            )
        # Local development / tests: random per-process secret, never a guessable one.
        logger.warning("JWT_SECRET not set; using a random development secret (tokens reset on restart).")
        return secrets.token_urlsafe(48)
    if IS_PRODUCTION and len(secret) < 32:
        logger.warning("JWT_SECRET is shorter than 32 characters; use a longer random value.")
    return secret


def normalize_database_url(url: str) -> str:
    """Make a hosted Postgres URL usable by SQLAlchemy + psycopg2.

    - Neon/Render/Railway hand out postgres:// or postgresql://; pin the psycopg2 driver
      (SQLAlchemy 2.1 otherwise defaults to psycopg 3, which isn't installed).
    - Neon requires TLS: add sslmode=require if the URL doesn't already set it.
    """
    url = (url or "").strip().strip('"').strip("'")
    for prefix in ("postgres://", "postgresql://", "postgresql+psycopg://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg2://" + url[len(prefix):]
            break
    if ".neon.tech" in url and "sslmode=" not in url:
        url += ("&" if "?" in url else "?") + "sslmode=require"
    return url


def _csv(name: str, default: str = "") -> list[str]:
    return [v.strip() for v in os.getenv(name, default).split(",") if v.strip()]


class Settings:
    ENVIRONMENT: str = ENVIRONMENT
    IS_PRODUCTION: bool = IS_PRODUCTION

    _database_url: str = os.getenv("DATABASE_URL", "postgresql+psycopg2://postgres:postgres@localhost:5432/gymdiet")

    @property
    def DATABASE_URL(self) -> str:
        return normalize_database_url(self._database_url)

    JWT_SECRET: str = _load_jwt_secret()
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
    # Mobile users stay signed in for 7 days by default; the app sends them to login on expiry.
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", str(60 * 24 * 7)))

    OPENAI_API_KEY: str | None = os.getenv("OPENAI_API_KEY")
    # gpt-4o-mini (the old default) shuts down on 2027-01-14. GPT-5.6 Luna is OpenAI's
    # low-cost current model and takes images, so it does chat, text parsing and photos.
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-5.6-luna")
    # Photo logging needs a vision model; voice logging a transcription model
    OPENAI_VISION_MODEL: str = os.getenv("OPENAI_VISION_MODEL", os.getenv("OPENAI_MODEL", "gpt-5.6-luna"))
    # Tried once when the main model is refused (unknown model, bad parameter). Empty = no fallback.
    OPENAI_FALLBACK_MODEL: str = os.getenv("OPENAI_FALLBACK_MODEL", "gpt-5.4-mini")
    OPENAI_TRANSCRIBE_MODEL: str = os.getenv("OPENAI_TRANSCRIBE_MODEL", "gpt-4o-mini-transcribe")

    # Pro plan. Off until payments are wired up: AI logging stays unlimited and
    # the app only shows the plan screen as "coming soon".
    PAYWALL_ENABLED: bool = os.getenv("PAYWALL_ENABLED", "false").lower() in ("1", "true", "yes")
    FREE_AI_LOGS_PER_WEEK: int = int(os.getenv("FREE_AI_LOGS_PER_WEEK", "3"))

    # 3D exercise animations (media/3d). THREE_D_ENABLED=false switches them off in the app without a
    # new APK: the manifest then lists no exercises, the files stop being served, and exercise pages
    # show their photos and videos as before.
    THREE_D_ENABLED: bool = os.getenv("THREE_D_ENABLED", "true").lower() in ("1", "true", "yes")

    DEFAULT_TARGET_CALORIES: int = int(os.getenv("DEFAULT_TARGET_CALORIES", "2000"))
    DEFAULT_TARGET_PROTEIN: int = int(os.getenv("DEFAULT_TARGET_PROTEIN", "150"))
    DEFAULT_TARGET_CARBS: int = int(os.getenv("DEFAULT_TARGET_CARBS", "250"))
    DEFAULT_TARGET_FATS: int = int(os.getenv("DEFAULT_TARGET_FATS", "60"))

    # Timezone used when a gym's city isn't in the timezone map (most users are in India).
    DEFAULT_TIMEZONE: str = os.getenv("DEFAULT_TIMEZONE", "Asia/Kolkata")

    # Browser origins allowed to call the API. The mobile app doesn't need CORS.
    CORS_ORIGINS: list[str] = _csv("CORS_ORIGINS")

    # Simple per-instance rate limits
    LOGIN_RATE_LIMIT_PER_MINUTE: int = int(os.getenv("LOGIN_RATE_LIMIT_PER_MINUTE", "10"))
    AI_RATE_LIMIT_PER_MINUTE: int = int(os.getenv("AI_RATE_LIMIT_PER_MINUTE", "10"))
    AI_RATE_LIMIT_PER_DAY: int = int(os.getenv("AI_RATE_LIMIT_PER_DAY", "200"))


settings = Settings()
