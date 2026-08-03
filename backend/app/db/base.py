from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Declarative base for ORM models.

    Models are not defined yet. When they are, import them here so Alembic's
    autogenerate sees them via Base.metadata.
    """
