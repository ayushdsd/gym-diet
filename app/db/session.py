from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.core.config import settings

# Settings.DATABASE_URL already handles the postgres:// to postgresql:// conversion
# Neon's free tier suspends the database after ~5 idle minutes and Render's free web
# service sleeps after ~15, so check connections before use and recycle them often.
_kwargs = {"pool_pre_ping": True, "future": True}
if settings.DATABASE_URL.startswith("postgresql"):
    _kwargs.update(pool_size=5, max_overflow=5, pool_recycle=300)
engine = create_engine(settings.DATABASE_URL, **_kwargs)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, future=True)



