"""Dashboard, learning progress and vocabulary."""

from django.db.models import Sum
from django.http import JsonResponse
from django.views.decorators.http import require_GET, require_POST

from ..access import api_login_required
from ..input import _json_body, Field, invalid_input, json_input, text
from ..models import (
    BotExchange,
    ChatHistory,
    QuizAttempt,
    QuizResult,
    Scene,
    UserProgress,
    UserVocabulary,
    WritingExercise,
)
from ..presenters import (
    _dashboard_learning_plan,
    _get_profile,
    _premium_hints_for_user,
    _recommendations_for_user,
    _serialize_profile,
    _serialize_writing_exercise,
)
from ..progress import resolve_progress_scene


@api_login_required
@require_GET
def dashboard(request):
    attempts = QuizResult.objects.filter(user=request.user)
    total_score = attempts.aggregate(total=Sum("score"))["total"] or 0
    total_questions = attempts.aggregate(total=Sum("total"))["total"] or 0
    progress = UserProgress.objects.filter(user=request.user)
    vocabulary = UserVocabulary.objects.filter(user=request.user)

    by_topic = {}
    for attempt in attempts:
        item = by_topic.setdefault(
            attempt.topic_id,
            {"topicId": attempt.topic_id, "topicLabel": attempt.topic_label, "score": 0, "total": 0, "attempts": 0},
        )
        item["score"] += attempt.score
        item["total"] += attempt.total
        item["attempts"] += 1

    recent_attempts = [
        {
            "id": attempt.id,
            "topicId": attempt.topic_id,
            "topicLabel": attempt.topic_label,
            "score": attempt.score,
            "total": attempt.total,
            "percentage": attempt.percentage,
            "durationSeconds": attempt.duration_seconds,
            "difficulty": attempt.difficulty,
            "createdAt": attempt.created_at.isoformat(),
        }
        for attempt in attempts[:8]
    ]
    attempts_with_time = [attempt for attempt in attempts if attempt.duration_seconds > 0]
    average_duration = (
        round(sum(attempt.duration_seconds for attempt in attempts_with_time) / len(attempts_with_time))
        if attempts_with_time
        else 0
    )

    chats = [
        _serialize_writing_exercise(item)
        for item in WritingExercise.objects.filter(user=request.user)[:5]
    ]

    return JsonResponse(
        {
            "summary": {
                "totalScore": total_score,
                "totalQuestions": total_questions,
                "attemptCount": attempts.count(),
                "average": round((total_score / total_questions) * 100) if total_questions else 0,
                "averageDurationSeconds": average_duration,
            },
            "byTopic": list(by_topic.values()),
            "recentAttempts": recent_attempts,
            "botHistory": chats,
            "progress": {
                "completedScenes": progress.filter(status="completed").count(),
                "startedScenes": progress.count(),
                "totalScenes": Scene.objects.filter(is_published=True, category__is_published=True).count(),
            },
            "learningPlan": _dashboard_learning_plan(request.user, by_topic),
            "premiumHints": _premium_hints_for_user(request.user),
            "vocabulary": [
                {"id": item.id, "wordDe": item.word_de, "translationRu": item.translation_ru}
                for item in vocabulary[:8]
            ],
            "recommendations": _recommendations_for_user(request.user, total_score, total_questions),
            "goals": {"dailyMinutes": 10, "dailyScenes": 1},
            "badges": list(request.user.achievements.values("code", "title")),
            "settings": _serialize_profile(_get_profile(request.user)),
        }
    )


@api_login_required
@require_POST
@json_input(topicId=text(64), sceneId=text(160), status=text(16, choices=("started", "completed")), completedExercises=Field(kind=int))
def save_progress(request):
    data = _json_body(request)
    if not _get_profile(request.user).save_progress:
        return _saving_disabled()
    topic_id = data.get("topicId", "")
    status = data.get("status", "started")
    scene_key, scene = resolve_progress_scene(topic_id, data.get("sceneId", ""))
    if not scene_key:
        return invalid_input("Die Szene gehört nicht zu diesem veröffentlichten Thema.", code="invalid_scene")

    progress, _created = UserProgress.objects.update_or_create(
        user=request.user,
        topic_id=topic_id,
        scene_key=scene_key,
        defaults={"scene": scene, "status": status, "completed_exercises": data.get("completedExercises", 0)},
    )
    return JsonResponse(
        {
            "progress": {
                "topicId": progress.topic_id,
                "sceneId": progress.scene_key,
                "status": progress.status,
                "completedExercises": progress.completed_exercises,
            }
        },
        status=201,
    )


@api_login_required
@require_POST
@json_input(wordDe=text(160), translationRu=text(220), topicId=text(64), notes=text(4000))
def save_vocabulary(request):
    data = _json_body(request)
    if not _get_profile(request.user).save_progress:
        return _saving_disabled()
    word_de = data.get("wordDe", "").strip()
    translation_ru = data.get("translationRu", "").strip()
    if not word_de or not translation_ru:
        return JsonResponse({"error": "Укажите слово и перевод."}, status=400)

    item, _created = UserVocabulary.objects.update_or_create(
        user=request.user,
        word_de=word_de,
        defaults={
            "translation_ru": translation_ru,
            "source_topic_id": data.get("topicId", ""),
            "notes": data.get("notes", ""),
        },
    )
    return JsonResponse({"vocabulary": {"id": item.id, "wordDe": item.word_de, "translationRu": item.translation_ru}}, status=201)


@api_login_required
@require_POST
def clear_learning_progress(request):
    deleted = {
        "quizAttempts": QuizAttempt.objects.filter(user=request.user).delete()[0],
        "sceneProgress": UserProgress.objects.filter(user=request.user).delete()[0],
        "vocabulary": UserVocabulary.objects.filter(user=request.user).delete()[0],
        "botExchanges": BotExchange.objects.filter(user=request.user).delete()[0],
        "chatHistory": ChatHistory.objects.filter(user=request.user).delete()[0],
        "writingExercises": WritingExercise.objects.filter(user=request.user).delete()[0],
    }
    request.user.achievements.clear()
    return JsonResponse({"ok": True, "deleted": deleted})


def _saving_disabled():
    return JsonResponse({
        "error": "Das Speichern des Lernfortschritts ist in Ihren Einstellungen deaktiviert.",
        "code": "save_progress_disabled",
    }, status=403)
