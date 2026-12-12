"""Response data of the learning API, kept apart from request handling."""

from .data import TOPICS
from .models import Category, Scene, UserProfile, UserProgress


def _serialize_subscription(subscription):
    return {
        "id": subscription.id,
        "planCode": subscription.plan.code,
        "planName": subscription.plan.name,
        "status": subscription.status,
        "currentPeriodEnd": subscription.current_period_end.isoformat() if subscription.current_period_end else None,
        "cancelAtPeriodEnd": subscription.cancel_at_period_end,
        "grantsPremiumAccess": subscription.grants_premium_access,
    }


def _serialize_feedback(feedback):
    return {
        "id": feedback.id,
        "category": feedback.category,
        "status": feedback.status,
        "message": feedback.message,
        "createdAt": feedback.created_at.isoformat(),
    }


def _get_profile(user):
    profile, _created = UserProfile.objects.get_or_create(user=user)
    return profile


def _serialize_writing_exercise(item):
    return {
        "id": item.id,
        "topicId": item.topic_id,
        "topicLabel": item.topic_label,
        "prompt": item.prompt,
        "userText": item.user_text,
        "correction": item.correction,
        "explanation": item.explanation,
        "status": item.status,
        "createdAt": item.created_at.isoformat(),
    }


def _topic_label(topic_id):
    if topic_id in TOPICS:
        return TOPICS[topic_id]["label"]
    category = Category.objects.filter(slug=topic_id).first()
    if category:
        return category.title_de
    return topic_id


def _serialize_profile(profile):
    return {
        "role": profile.role,
        "premiumStatus": profile.premium_status,
        "hasPremiumAccess": profile.has_premium_access,
        "emailVerified": profile.email_verified,
        "interfaceLanguage": profile.interface_language,
        "explanationLanguage": profile.explanation_language,
        "level": profile.level,
        "mainGoal": profile.main_goal,
        "preferredTopic": profile.preferred_topic,
        "saveProgress": profile.save_progress,
    }


def _serialize_user(user, profile):
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "isStaff": user.is_staff,
        "roles": list(user.groups.values_list("name", flat=True)),
        "settings": _serialize_profile(profile),
    }


def _dashboard_learning_plan(user, by_topic):
    profile = _get_profile(user)
    completed_scenes = set(
        UserProgress.objects.filter(user=user, status="completed", scene__isnull=False).values_list("scene_id", flat=True)
    )
    scene_query = Scene.objects.filter(is_published=True, category__is_published=True)
    if not profile.has_premium_access:
        scene_query = scene_query.filter(is_premium=False)
    next_scene = scene_query.exclude(pk__in=completed_scenes).order_by("category__order", "topic_id", "title").first()
    if next_scene is None:
        next_scene = scene_query.order_by("category__order", "topic_id", "title").first()

    review_topics = []
    for item in by_topic.values():
        percentage = round((item["score"] / item["total"]) * 100) if item["total"] else 0
        if percentage < 75:
            review_topics.append({
                "topicId": item["topicId"],
                "topicLabel": item["topicLabel"],
                "percentage": percentage,
                "reason": "Повторите тему: результат ниже 75%.",
            })
    review_topics = sorted(review_topics, key=lambda item: item["percentage"])[:3]

    return {
        "nextScene": _serialize_dashboard_scene(next_scene) if next_scene else None,
        "reviewTopics": review_topics,
    }


def _serialize_dashboard_scene(scene):
    return {
        "id": scene.slug,
        "topicId": scene.topic_id,
        "title": scene.title,
        "level": scene.level.upper(),
        "isPremium": scene.is_premium,
    }


def _premium_hints_for_user(user):
    profile = _get_profile(user)
    if profile.has_premium_access:
        return []
    scenes = Scene.objects.filter(is_published=True, category__is_published=True, is_premium=True).order_by("category__order", "topic_id", "title")[:3]
    return [
        {
            "id": scene.slug,
            "title": scene.title,
            "topicId": scene.topic_id,
            "reason": "Premium-Szene: später mit aktivem Premium-Zugang verfügbar.",
        }
        for scene in scenes
    ]


def _recommendations_for_user(user, total_score, total_questions):
    profile = _get_profile(user)
    if total_questions == 0:
        return ["Начните с короткой сцены и сохраните первый результат викторины."]
    average = total_score / total_questions
    if average < 0.7:
        return [f"Повторите тему «{profile.preferred_topic or 'Пекарня'}» в режиме сцен, затем попробуйте викторину ещё раз."]
    return ["Отлично. Теперь попробуйте письменную практику и потренируйте более длинные ответы."]
