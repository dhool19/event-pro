from fastapi import APIRouter
from models.user_model import GermanState

router = APIRouter(prefix="/locations", tags=["Locations"])


@router.get("/states")
def get_all_locations():
    return [{"value": state.value, "label": state.value} for state in GermanState]
