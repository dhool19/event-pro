"""allow free events

Revision ID: c3590bb4386d
Revises: 7d5fbaef11a1
Create Date: 2026-12-04 12:45:03.003006

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c3590bb4386d'
down_revision: Union[str, Sequence[str], None] = '7d5fbaef11a1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
