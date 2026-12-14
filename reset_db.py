"""
Reset database - drops all tables and recreates them.
Run this after schema changes: python reset_db.py
"""

from backend.database import engine, init_db, Base

if __name__ == "__main__":
    print("Dropping all tables...")
    Base.metadata.drop_all(bind=engine)
    print("Creating fresh tables...")
    init_db()
    print("[OK] Database reset complete. Run: python seed_data.py")
