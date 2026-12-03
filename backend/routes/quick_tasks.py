from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from auth import CurrentUser
from database import get_db
from models import QuickTask, User
from schemas import QuickTaskCreate, QuickTaskRead, QuickTaskStatusUpdate

router = APIRouter(prefix="/quick-tasks", tags=["Quick Tasks"])


def _get_quick_task(task_id: int, user: User, db: Session) -> QuickTask:
    task = (
        db.query(QuickTask)
        .filter(
            QuickTask.quick_task_id == task_id,
            QuickTask.user_id == user.user_id,
        )
        .first()
    )
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found.")
    return task


@router.get("/", response_model=list[QuickTaskRead])
def list_quick_tasks(user: CurrentUser, db: Session = Depends(get_db)):
    return (
        db.query(QuickTask)
        .filter(QuickTask.user_id == user.user_id)
        .order_by(QuickTask.due_date, QuickTask.quick_task_id)
        .all()
    )


@router.post(
    "/",
    response_model=QuickTaskRead,
    status_code=status.HTTP_201_CREATED,
)
def create_quick_task(
    payload: QuickTaskCreate,
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    task = QuickTask(user_id=user.user_id, **payload.model_dump())
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/{task_id}", response_model=QuickTaskRead)
def update_quick_task_status(
    task_id: int,
    payload: QuickTaskStatusUpdate,
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    task = _get_quick_task(task_id, user, db)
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
def delete_quick_task(
    task_id: int,
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    task = _get_quick_task(task_id, user, db)
    db.delete(task)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
