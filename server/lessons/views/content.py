"""Public learning content: topics, scenes and page texts."""

from django.http import JsonResponse
from django.views.decorators.http import require_GET

from ..data import PAGE_CONTENT, TOPICS
from ..learning_content import (
    category_summaries_from_db,
    pronunciation_for_topic,
    scene_cards_from_db,
    scene_exercises,
)


@require_GET
def topics(request):
    payload = [
        {
            "id": topic_id,
            "label": topic["label"],
            "icon": topic["icon"],
            "ru": topic["ru"],
            "phraseCount": len(topic["phrases"]),
            "quizCount": len(topic["quiz"]),
        }
        for topic_id, topic in TOPICS.items()
    ]
    db_payload = category_summaries_from_db()
    if db_payload:
        merged = {item["id"]: item for item in payload}
        merged.update({item["id"]: item for item in db_payload})
        payload = list(merged.values())
    return JsonResponse({"topics": payload})


@require_GET
def scenes(request):
    db_payload = scene_cards_from_db()
    if db_payload:
        return JsonResponse({"scenes": db_payload})

    payload = []
    for topic_id, topic in TOPICS.items():
        payload.append(
            {
                "id": topic_id,
                "title": topic["label"],
                "icon": topic["icon"],
                "ru": topic["ru"],
                "dialogues": topic["phrases"],
                "pronunciation": pronunciation_for_topic(topic_id),
                "exercises": scene_exercises(topic_id),
            }
        )
    return JsonResponse({"scenes": payload})


@require_GET
def page_content(request):
    return JsonResponse(PAGE_CONTENT)
