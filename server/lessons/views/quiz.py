"""Quiz questions and their evaluation."""

import json

from django.db import DatabaseError
from django.http import JsonResponse
from django.views.decorators.http import require_GET, require_POST

from ..access import api_login_required
from ..data import TOPICS
from ..learning_content import category_detail_from_db
from ..presenters import _get_profile
from ..quiz_service import evaluate_quiz, public_topic, QuizContractError


@require_GET
def topic_detail(request, topic_id):
    read_mode = request.GET.get("view")
    include_quiz = read_mode != "learn"
    include_learning = read_mode != "quiz"
    try:
        payload = category_detail_from_db(topic_id, include_quiz=include_quiz, include_learning=include_learning)
        if payload is None:
            topic = TOPICS.get(topic_id)
            if topic is None:
                return JsonResponse({"error": "Тема не найдена."}, status=404)
            payload = {"id": topic_id, **topic}
            if not include_learning:
                payload = {key: payload.get(key) for key in ("id", "label", "icon", "ru", "quiz", "free_answer")}
            if not include_quiz:
                payload["quiz"] = []
                payload.pop("free_answer", None)
        if include_quiz:
            auth_error = _quiz_access_error(request)
            if auth_error is not None:
                return auth_error
            payload = public_topic(request, payload)
        response = JsonResponse(payload)
        if include_quiz:
            response["Cache-Control"] = "no-store"
        return response
    except QuizContractError as error:
        return _quiz_error(error)
    except DatabaseError:
        return _quiz_error(QuizContractError("Quiz is temporarily unavailable.", status=503, code="quiz_unavailable"))


@require_POST
def save_quiz_attempt(request):
    try:
        data = json.loads(request.body.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return _quiz_error(QuizContractError())
    try:
        auth_error = _quiz_access_error(request)
        if auth_error is not None:
            return auth_error
        result, newly_saved = evaluate_quiz(request, data, _get_profile)
    except QuizContractError as error:
        return _quiz_error(error)
    except DatabaseError:
        return _quiz_error(QuizContractError("Quiz result could not be saved. Please retry.", status=503, code="quiz_save_failed"))
    return JsonResponse(result, status=201 if result["saved"] else 200)


def _quiz_access_error(request):
    # Public guest quizzes remain available, but an expired account never becomes a guest attempt.
    if request.user.is_authenticated or request.COOKIES.get("learning_auth_token"):
        return api_login_required(lambda current_request: None)(request)
    return None


def _quiz_error(error):
    return JsonResponse({"error": str(error), "code": error.code}, status=error.status)
