from functools import lru_cache
from sentence_transformers import SentenceTransformer
import numpy as np

from core.config import EMBEDDING_MODEL


@lru_cache(maxsize=1)
def get_model():
    return SentenceTransformer(EMBEDDING_MODEL)


def search_events(query, events, limit=10, min_score=0.25):
    if not events:
        return []

    model = get_model()

    documents = [
        f"{event.title}. {event.title}. {event.city}. {event.description}"
        for event in events
    ]

    event_embeddings = model.encode(documents, normalize_embeddings=True)
    query_embeddings = model.encode(query, normalize_embeddings=True)

    scores = np.dot(event_embeddings, query_embeddings)
    ranked_indices = np.argsort(-scores)

    top_scored = scores[ranked_indices[0]]
    threshold = max(min_score, top_scored * 0.6)

    return [events[i] for i in ranked_indices if scores[i] >= threshold][:limit]
