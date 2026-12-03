
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from auth import CurrentUser
from database import get_db
from models import Subject, Topic, User
from schemas import (
    SubjectCreate,
    SubjectRead,
    SubjectUpdate,
    TopicCreate,
    TopicRead,
    TopicUpdate,
)

router = APIRouter(prefix="/subjects", tags=["Subjects"])


def _get_subject(subject_id: int, user: User, db: Session) -> Subject:
    subject = (
        db.query(Subject)
        .filter(Subject.subject_id == subject_id, Subject.user_id == user.user_id)
        .first()
    )
    if subject is None:
        raise HTTPException(status_code=404, detail="Subject not found.")
    return subject


def _get_topic(topic_id: int, subject_id: int, db: Session) -> Topic:
    topic = (
        db.query(Topic)
        .filter(Topic.topic_id == topic_id, Topic.subject_id == subject_id)
        .first()
    )
    if topic is None:
        raise HTTPException(status_code=404, detail="Topic not found.")
    return topic


@router.get("/", response_model=list[SubjectRead])
def list_subjects(user: CurrentUser, db: Session = Depends(get_db)):
    return (
        db.query(Subject)
        .filter(Subject.user_id == user.user_id)
        .order_by(Subject.subject_id)
        .all()
    )


@router.post("/", response_model=SubjectRead, status_code=status.HTTP_201_CREATED)
def create_subject(
    payload: SubjectCreate, user: CurrentUser, db: Session = Depends(get_db)
):
    subject = Subject(user_id=user.user_id, **payload.model_dump())
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return subject


@router.get("/{subject_id}", response_model=SubjectRead)
def get_subject(subject_id: int, user: CurrentUser, db: Session = Depends(get_db)):
    return _get_subject(subject_id, user, db)


@router.patch("/{subject_id}", response_model=SubjectRead)
def update_subject(
    subject_id: int,
    payload: SubjectUpdate,
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    subject = _get_subject(subject_id, user, db)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(subject, field, value)
    db.commit()
    db.refresh(subject)
    return subject


@router.delete("/{subject_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subject(
    subject_id: int, user: CurrentUser, db: Session = Depends(get_db)
):
    subject = _get_subject(subject_id, user, db)
    db.delete(subject)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{subject_id}/topics", response_model=list[TopicRead])
def list_topics(
    subject_id: int, user: CurrentUser, db: Session = Depends(get_db)
):
    _get_subject(subject_id, user, db)
    return (
        db.query(Topic)
        .filter(Topic.subject_id == subject_id)
        .order_by(Topic.topic_id)
        .all()
    )


@router.post(
    "/{subject_id}/topics",
    response_model=TopicRead,
    status_code=status.HTTP_201_CREATED,
)
def create_topic(
    subject_id: int,
    payload: TopicCreate,
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    _get_subject(subject_id, user, db)
    topic = Topic(subject_id=subject_id, **payload.model_dump())
    db.add(topic)
    db.commit()
    db.refresh(topic)
    return topic


@router.patch("/{subject_id}/topics/{topic_id}", response_model=TopicRead)
def update_topic(
    subject_id: int,
    topic_id: int,
    payload: TopicUpdate,
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    _get_subject(subject_id, user, db)
    topic = _get_topic(topic_id, subject_id, db)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(topic, field, value)
    db.commit()
    db.refresh(topic)
    return topic


@router.delete(
    "/{subject_id}/topics/{topic_id}", status_code=status.HTTP_204_NO_CONTENT
)
def delete_topic(
    subject_id: int,
    topic_id: int,
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    _get_subject(subject_id, user, db)
    topic = _get_topic(topic_id, subject_id, db)
    db.delete(topic)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
