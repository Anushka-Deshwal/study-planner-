
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session, joinedload

from auth import CurrentUser
from database import get_db
from models import Schedule, Task
from schemas import TaskRead, TaskStatusUpdate

router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.get("/", response_model=list[TaskRead])
def list_tasks(user: CurrentUser, db: Session = Depends(get_db)):
    return (
        db.query(Task)
        .join(Schedule, Task.schedule_id == Schedule.schedule_id)
        .options(joinedload(Task.topic))
        .filter(Schedule.user_id == user.user_id)
        .order_by(Task.scheduled_date, Task.start_time)
        .all()
    )


@router.patch("/{task_id}", response_model=TaskRead)
def update_task_status(
    task_id: int,
    payload: TaskStatusUpdate,
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    task = (
        db.query(Task)
        .join(Schedule, Task.schedule_id == Schedule.schedule_id)
        .options(joinedload(Task.topic))
        .filter(Task.task_id == task_id, Schedule.user_id == user.user_id)
        .first()
    )
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found.")

    task.status = payload.status
    task.completed_at = (
        datetime.now(timezone.utc).replace(tzinfo=None)
        if payload.status == "completed"
        else None
    )
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: int,
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    task = (
        db.query(Task)
        .join(Schedule, Task.schedule_id == Schedule.schedule_id)
        .filter(Task.task_id == task_id, Schedule.user_id == user.user_id)
        .first()
    )
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found.")
    db.delete(task)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
