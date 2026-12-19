"""Writing practice, tutor answers and the related feature status."""

from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from ..access import api_login_required, premium_required
from ..ai_service import get_gpt_service
from ..input import _json_body, json_input, text
from ..models import BotExchange, ChatHistory, UserProfile, WritingExercise
from ..presenters import _get_profile, _serialize_writing_exercise, _topic_label
from ..realtime import realtime_feature_status, send_user_notification


@api_login_required
@require_POST
@json_input(question=text(10000), prompt=text(4000), topicId=text(64))
def bot_reply(request):
    data = _json_body(request)
    question = data.get("question", "").strip()
    if not question:
        return JsonResponse({"error": "Напишите вопрос или ответ."}, status=400)

    profile = _get_profile(request.user)
    prompt = data.get("prompt", "Свободная письменная практика").strip() or "Свободная письменная практика"
    topic_id = data.get("topicId", profile.preferred_topic or "baeckerei").strip() or "baeckerei"
    topic_label = _topic_label(topic_id)
    feedback = get_gpt_service().writing_feedback(question, prompt, profile)
    correction = feedback.correction
    explanation = feedback.explanation
    answer = feedback.answer
    if not profile.save_progress:
        exercise = WritingExercise(
            user=request.user, topic_id=topic_id, topic_label=topic_label, prompt=prompt,
            user_text=question, correction=correction, explanation=explanation, created_at=timezone.now(),
        )
        return JsonResponse({
            "exchange": {"id": None, "question": question, "answer": answer},
            "exercise": _serialize_writing_exercise(exercise), "saved": False, "source": feedback.source,
        })
    exchange = BotExchange.objects.create(user=request.user, question=question, answer=answer)
    ChatHistory.objects.create(
        user=request.user,
        mode="writing",
        user_message=question,
        bot_response=answer,
        correction=correction,
    )
    exercise = WritingExercise.objects.create(
        user=request.user,
        topic_id=topic_id,
        topic_label=topic_label,
        prompt=prompt,
        user_text=question,
        correction=correction,
        explanation=explanation,
    )
    send_user_notification(
        request.user.id,
        "bot_reply",
        {"exerciseId": exercise.id, "message": "Новая KI-коррекция готова."},
    )
    return JsonResponse({
        "exchange": {"id": exchange.id, "question": question, "answer": answer},
        "exercise": _serialize_writing_exercise(exercise),
        "saved": True, "source": feedback.source,
    })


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
    send_user_notification(
        request.user.id,
        "writing_correction",
        {"exerciseId": exercise.id, "message": "Новая Korrektur ist bereit."},
    )
    return JsonResponse({"exercise": _serialize_writing_exercise(exercise), "saved": True, "source": feedback.source}, status=201)


@api_login_required
@require_POST
@json_input(topicId=text(64), level=text(16, choices=(value for value, _label in UserProfile.LEVEL_CHOICES)), goal=text(160))
def adaptive_scene_preview(request):
    data = _json_body(request)
    profile = _get_profile(request.user)
    topic_id = data.get("topicId", profile.preferred_topic or "baeckerei").strip() or "baeckerei"
    level = data.get("level", profile.level).strip() or profile.level
    goal = data.get("goal", profile.main_goal).strip() or profile.main_goal
    scene = get_gpt_service().adaptive_scene(topic_id=topic_id, level=level, goal=goal)
    return JsonResponse({"adaptiveScene": scene})


@api_login_required
@require_GET
def ai_streaming_status(request):
    return JsonResponse({"streaming": get_gpt_service().streaming_status()})


@api_login_required
@require_GET
def realtime_status(request):
    return JsonResponse({"realtime": realtime_feature_status()})


@premium_required
@require_GET
def premium_feature_preview(request):
    return JsonResponse({"premium": {"ok": True, "message": "Premium route is protected server-side."}})
