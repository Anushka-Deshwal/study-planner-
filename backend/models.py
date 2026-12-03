
from sqlalchemy import (
    Column, Integer, String, Text, Date, Time,
    DateTime, ForeignKey, Enum
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from database import Base


# 1. USER MODEL
class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(150), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime, server_default=func.now())

    subjects = relationship("Subject", back_populates="user", cascade="all, delete-orphan")
    availability = relationship("Availability", back_populates="user", cascade="all, delete-orphan")
    schedules = relationship("Schedule", back_populates="user", cascade="all, delete-orphan")
    quick_tasks = relationship(
        "QuickTask", back_populates="user", cascade="all, delete-orphan"
    )


# 2. SUBJECT MODEL
class Subject(Base):
    __tablename__ = "subjects"

    subject_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False)
    subject_name = Column(String(150), nullable=False)
    priority = Column(Enum("low", "medium", "high"), default="medium", nullable=False)
    created_at = Column(DateTime, server_default=func.now())

    user = relationship("User", back_populates="subjects")
    topics = relationship("Topic", back_populates="subject", cascade="all, delete-orphan")


# 3. TOPIC MODEL
class Topic(Base):
    __tablename__ = "topics"

    topic_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    subject_id = Column(Integer, ForeignKey("subjects.subject_id", ondelete="CASCADE"), nullable=False)
    topic_name = Column(String(150), nullable=False)
    estimated_minutes = Column(Integer, nullable=False)
    difficulty = Column(Enum("easy", "medium", "hard"), default="medium", nullable=False)
    deadline = Column(Date, nullable=True)
    notes = Column(Text, nullable=True)

    subject = relationship("Subject", back_populates="topics")
    tasks = relationship(
        "Task", back_populates="topic", cascade="all, delete-orphan"
    )


# 4. AVAILABILITY MODEL
class Availability(Base):
    __tablename__ = "availability"

    availability_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False)
    day_of_week = Column(String(10), nullable=False)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)
    break_minutes = Column(Integer, default=10, nullable=False)

    user = relationship("User", back_populates="availability")


# 5. SCHEDULE MODEL
class Schedule(Base):
    __tablename__ = "schedules"

    schedule_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False)
    week_start = Column(Date, nullable=False)
    created_at = Column(DateTime, server_default=func.now())
    status = Column(Enum("active", "completed", "archived"), default="active", nullable=False)

    user = relationship("User", back_populates="schedules")
    tasks = relationship("Task", back_populates="schedule", cascade="all, delete-orphan")


# 6. TASK MODEL
class Task(Base):
    __tablename__ = "tasks"

    task_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    schedule_id = Column(Integer, ForeignKey("schedules.schedule_id", ondelete="CASCADE"), nullable=False)
    topic_id = Column(Integer, ForeignKey("topics.topic_id", ondelete="CASCADE"), nullable=False)
    scheduled_date = Column(Date, nullable=False)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)
    status = Column(Enum("pending", "completed", "missed"), default="pending", nullable=False)
    completed_at = Column(DateTime, nullable=True)

    schedule = relationship("Schedule", back_populates="tasks")
    topic = relationship("Topic", back_populates="tasks")


class QuickTask(Base):
    __tablename__ = "quick_tasks"

    quick_task_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False)
    title = Column(String(150), nullable=False)
    due_date = Column(Date, nullable=True)
    status = Column(Enum("pending", "completed"), default="pending", nullable=False)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, server_default=func.now())

    user = relationship("User", back_populates="quick_tasks")
