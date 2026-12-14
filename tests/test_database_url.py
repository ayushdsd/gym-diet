from app.core.config import normalize_database_url

NEON = "postgresql://neondb_owner:pw@ep-cool-name-a1b2c3-pooler.ap-southeast-1.aws.neon.tech/neondb"


def test_neon_url_with_sslmode_keeps_params():
    url = normalize_database_url(NEON + "?sslmode=require&channel_binding=require")
    assert url == "postgresql+psycopg2://" + NEON[len("postgresql://"):] + "?sslmode=require&channel_binding=require"


def test_neon_url_without_sslmode_gets_it():
    assert normalize_database_url(NEON).endswith("/neondb?sslmode=require")


def test_postgres_scheme_and_quotes():
    url = normalize_database_url("  'postgres://u:p@host:5432/db'  ")
    assert url == "postgresql+psycopg2://u:p@host:5432/db"


def test_sqlite_untouched():
    assert normalize_database_url("sqlite:///:memory:") == "sqlite:///:memory:"
