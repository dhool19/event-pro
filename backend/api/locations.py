import os

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query

from api.dependencies import require_organizer_or_admin
from models.user_model import GermanState

router = APIRouter(prefix="/locations", tags=["Locations"])


@router.get("/states")
def get_all_locations():
    return [{"value": state.value, "label": state.value} for state in GermanState]


@router.get(
    "/address-suggestions",
    dependencies=[Depends(require_organizer_or_admin)],
)
async def get_address_suggestions(q: str = Query(min_length=3, max_length=200)):
    api_key = os.getenv("GEOAPIFY_API_KEY")
    if not api_key:
        raise HTTPException(503, "Address suggestions are unavailable.")

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(
                "https://api.geoapify.com/v1/geocode/autocomplete",
                params={
                    "text": q.strip(),
                    "filter": "countrycode:de",
                    "lang": "de",
                    "limit": 5,
                    "format": "json",
                    "apiKey": api_key,
                },
            )
            response.raise_for_status()
            results = response.json()["results"]
    except (httpx.HTTPError, ValueError, KeyError):
        raise HTTPException(502, "Could not load address suggestions.") from None

    return [
        {
            "id": item["place_id"],
            "label": item["formatted"],
            "address_line1": item.get("address_line1", ""),
            "city": item.get("city") or item.get("town") or item.get("village") or "",
            "postal_code": item.get("postcode", ""),
            "state": item.get("state", ""),
            "latitude": item.get("lat"),
            "longitude": item.get("lon"),
        }
        for item in results
        if item.get("street")
        and item.get("housenumber")
        and item.get("lat") is not None
        and item.get("lon") is not None
    ]
