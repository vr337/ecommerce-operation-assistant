

from collections.abc import Generator

from api.app.core.config import get_settings
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

settings = get_settings()
engin = create_engine(url=settings.database_url,pool_pre_ping=True,pool_recycle=3600)
SessionLocal = sessionmaker(bind=engin,autoflush=False,autocommit=False)

def get_db()->Generator[Session,None,None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()