"""
Create inquests and inquest_panchas tables in PostgreSQL.
Run: python -m scripts.create_inquest_tables
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.models.models import Base
from app.models.inquest_models import Inquest, InquestPanch
from app.database import engine

def main():
    print("Creating inquest tables...")
    # Create only the inquest-related tables
    Base.metadata.create_all(engine, tables=[
        Inquest.__table__,
        InquestPanch.__table__
    ])
    print("✅ Tables 'inquests' and 'inquest_panchas' created successfully.")

if __name__ == "__main__":
    main()
