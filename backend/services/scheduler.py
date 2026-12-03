from collections.abc import Sequence
from datetime import date, datetime, time, timedelta
from typing import TypedDict

from models import Availability, Topic

MAX_SESSION_MINUTES = 60
_WEEKDAYS = (
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
)


class PlannedTask(TypedDict):
    topic_id: int
    scheduled_date: date
    start_time: time
    end_time: time


def build_weekly_plan(
    topics: Sequence[Topic],
    availability: Sequence[Availability],
    week_start: date,
    current_time: datetime | None = None,
) -> tuple[list[PlannedTask], list[int]]:
    current_time = current_time or datetime.now()
    if current_time.tzinfo is not None:
        current_time = current_time.replace(tzinfo=None)
    if current_time.second or current_time.microsecond:
        current_time = current_time.replace(second=0, microsecond=0) + timedelta(
            minutes=1
        )
    else:
        current_time = current_time.replace(microsecond=0)

    topic_order = sorted(
        topics,
        key=lambda topic: (
            topic.deadline or date.max,
            {"high": 0, "medium": 1, "low": 2}[topic.subject.priority],
            {"hard": 0, "medium": 1, "easy": 2}[topic.difficulty],
            topic.topic_id,
        ),
    )
    remaining = {topic.topic_id: topic.estimated_minutes for topic in topic_order}
    availability_by_day = {day: [] for day in _WEEKDAYS}
    for window in availability:
        availability_by_day[window.day_of_week.lower()].append(window)

    planned: list[PlannedTask] = []
    for day_offset, weekday in enumerate(_WEEKDAYS):
        scheduled_date = week_start + timedelta(days=day_offset)
        if scheduled_date < current_time.date():
            continue
        for window in sorted(
            availability_by_day[weekday], key=lambda item: item.start_time
        ):
            cursor = datetime.combine(scheduled_date, window.start_time)
            if scheduled_date == current_time.date():
                cursor = max(cursor, current_time)
            end = datetime.combine(scheduled_date, window.end_time)
            while cursor < end:
                topic = next(
                    (
                        item
                        for item in topic_order
                        if remaining[item.topic_id] > 0
                        and (item.deadline is None or scheduled_date <= item.deadline)
                    ),
                    None,
                )
                if topic is None:
                    break

                available_minutes = int((end - cursor).total_seconds() // 60)
                duration = min(
                    MAX_SESSION_MINUTES,
                    available_minutes,
                    remaining[topic.topic_id],
                )
                if duration <= 0:
                    break

                task_end = cursor + timedelta(minutes=duration)
                planned.append(
                    {
                        "topic_id": topic.topic_id,
                        "scheduled_date": scheduled_date,
                        "start_time": cursor.time(),
                        "end_time": task_end.time(),
                    }
                )
                remaining[topic.topic_id] -= duration
                cursor = task_end
                if cursor < end and window.break_minutes:
                    cursor += timedelta(minutes=window.break_minutes)

    unplanned = [topic_id for topic_id, minutes in remaining.items() if minutes > 0]
    return planned, unplanned