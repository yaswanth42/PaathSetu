"""CLI script to initialize the database and seed demonstration data."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database.seed import seed_database
from app.database.session import Base, SessionLocal, engine


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        print("PaathaSetu database initialized and seeded successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
