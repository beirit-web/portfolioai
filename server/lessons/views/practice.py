"""Writing practice and tutor answers."""

from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_http_methods

from ..access import api_login_required
from ..ai_service import get_gpt_service
from ..input import _json_body, json_input, text
from ..models import ChatHistory, WritingExercise
from ..presenters import _get_profile, _serialize_writing_exercise, _topic_label


@api_login_required
@require_http_methods(["GET", "POST"])
@json_input(text=text(10000), prompt=text(4000), topicId=text(64))
def writing_exercises(request):
    if request.method == "GET":
        exercises = WritingExercise.objects.filter(user=request.user)[:12]
        return JsonResponse({"exercises": [_serialize_writing_exercise(item) for item in exercises]})

    data = _json_body(request)
    user_text = data.get("text", "").strip()
    prompt = data.get("prompt", "").strip()
    topic_id = data.get("topicId", "baeckerei").strip() or "baeckerei"
    if not user_text or not prompt:
        return JsonResponse({"error": "Напишите текст и выберите задание."}, status=400)

    profile = _get_profile(request.user)
    feedback = get_gpt_service().writing_feedback(user_text, prompt, profile)
    correction = feedback.correction
    explanation = feedback.explanation
    if not profile.save_progress:
        exercise = WritingExercise(
            user=request.user, topic_id=topic_id, topic_label=_topic_label(topic_id), prompt=prompt,
            user_text=user_text, correction=correction, explanation=explanation, created_at=timezone.now(),
        )
        return JsonResponse({"exercise": _serialize_writing_exercise(exercise), "saved": False, "source": feedback.source})
    exercise = WritingExercise.objects.create(
        user=request.user,
        topic_id=topic_id,
        topic_label=_topic_label(topic_id),
        prompt=prompt,
        user_text=user_text,
        correction=correction,
        explanation=explanation,
    )
    ChatHistory.objects.create(
        user=request.user,
        mode="writing",
        user_message=user_text,
        bot_response=explanation,
        correction=correction,
    )
    return JsonResponse({"exercise": _serialize_writing_exercise(exercise), "saved": True, "source": feedback.source}, status=201)


