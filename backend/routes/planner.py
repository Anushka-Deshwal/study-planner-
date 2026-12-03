
from collections import defaultdict
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from auth import CurrentUser
from database import get_db
from models import Availability, Schedule, Subject, Task, Topic
from schemas import (
    AvailabilityItem,
    AvailabilityRead,
    GenerateSchedule,
    PlannerResult,
    ScheduleDetail,
    ScheduleRead,
)
from services.scheduler import build_weekly_plan

router = APIRouter(prefix="/planner", tags=["Study Planner"])


@router.get("/availability", response_model=list[AvailabilityRead])
def get_availability(user: CurrentUser, db: Session = Depends(get_db)):
    return (
        db.query(Availability)
        .filter(Availability.user_id == user.user_id)
        .order_by(Availability.day_of_week, Availability.start_time)
        .all()
    )


@router.put("/availability", response_model=list[AvailabilityRead])
def replace_availability(
    items: list[AvailabilityItem],
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    by_day = defaultdict(list)
    for item in items:
        by_day[item.day_of_week].append(item)
    for windows in by_day.values():
        windows.sort(key=lambda item: item.start_time)
        for earlier, later in zip(windows, windows[1:]):
            if earlier.end_time > later.start_time:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Availability windows on the same day must not overlap.",
                )

    db.query(Availability).filter(
        Availability.user_id == user.user_id
    ).delete(synchronize_session=False)
    records = [
        Availability(user_id=user.user_id, **item.model_dump()) for item in items
    ]
    db.add_all(records)
    db.commit()
    for record in records:
        db.refresh(record)
    return records


@router.post("/generate", response_model=PlannerResult)
def generate_schedule(
    payload: GenerateSchedule,
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    today = date.today()
    current_week_start = today - timedelta(days=today.weekday())
    if payload.week_start < current_week_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Schedules cannot be generated for a past week.",
        )

    topics = (
        db.query(Topic)
        .join(Subject, Topic.subject_id == Subject.subject_id)
        .options(joinedload(Topic.subject))
        .filter(Subject.user_id == user.user_id)
        .order_by(Topic.topic_id)
        .all()
    )
    availability = (
        db.query(Availability)
        .filter(Availability.user_id == user.user_id)
        .all()
    )
    if not topics:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Add at least one topic before generating a schedule.",
        )
    if not availability:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Set availability before generating a schedule.",
        )

    existing = (
        db.query(Schedule)
        .filter(
            Schedule.user_id == user.user_id,
            Schedule.week_start == payload.week_start,
            Schedule.status == "active",
        )
        .all()
    )
    if existing and not payload.replace_existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An active schedule already exists for this week. Set replace_existing to archive it and generate another.",
        )

    planned, unplanned_topic_ids = build_weekly_plan(
        topics, availability, payload.week_start
    )
    if not planned:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No study time could be scheduled. Check availability and topic deadlines.",
        )

    for schedule in existing:
        schedule.status = "archived"

    schedule = Schedule(user_id=user.user_id, week_start=payload.week_start)
    db.add(schedule)
    db.flush()
    tasks = [
        Task(schedule_id=schedule.schedule_id, **item) for item in planned
    ]
    db.add_all(tasks)
    db.commit()

    schedule = db.query(Schedule).filter(
        Schedule.schedule_id == schedule.schedule_id
    ).first()
    tasks = (
        db.query(Task)
        .options(joinedload(Task.topic))
        .filter(Task.schedule_id == schedule.schedule_id)
        .order_by(Task.scheduled_date, Task.start_time)
        .all()
    )
    return PlannerResult(
        schedule=schedule,
        tasks=tasks,
        unplanned_topic_ids=unplanned_topic_ids,
    )


@router.get("/schedules", response_model=list[ScheduleRead])
def list_schedules(user: CurrentUser, db: Session = Depends(get_db)):
    return (
        db.query(Schedule)
        .filter(Schedule.user_id == user.user_id)
        .order_by(Schedule.week_start.desc())
        .all()
    )


@router.get("/schedules/{schedule_id}", response_model=ScheduleDetail)
def get_schedule(
    schedule_id: int, user: CurrentUser, db: Session = Depends(get_db)
):
    schedule = (
        db.query(Schedule)
        .options(joinedload(Schedule.tasks).joinedload(Task.topic))
        .filter(
            Schedule.schedule_id == schedule_id,
            Schedule.user_id == user.user_id,
        )
        .first()
    )
    if schedule is None:
        raise HTTPException(status_code=404, detail="Schedule not found.")
    response = ScheduleDetail.model_validate(schedule)
    response.tasks.sort(key=lambda task: (task.scheduled_date, task.start_time))
    return response
