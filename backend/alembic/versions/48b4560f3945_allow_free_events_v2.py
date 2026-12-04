"""allow free events:v2

Revision ID: 48b4560f3945
Revises: c3590bb4386d
Create Date: 2026-12-04 12:49:29.146620

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '48b4560f3945'
down_revision: Union[str, Sequence[str], None] = 'c3590bb4386d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
