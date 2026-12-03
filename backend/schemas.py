import re
from datetime import date, datetime, time
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class APIModel(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="forbid")


class UserCreate(APIModel):
    name: str = Field(min_length=1, max_length=150)
    email: str = Field(min_length=3, max_length=150)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Name must not be blank.")
        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        value = value.strip().lower()
        if not re.fullmatch(r"[^@\s]{1,64}@[^@\s.]+(?:\.[^@\s.]+)+", value):
            raise ValueError("A valid email address is required.")
        return value


class UserLogin(APIModel):
    email: str = Field(min_length=3, max_length=150)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        value = value.strip().lower()
        if not re.fullmatch(r"[^@\s]{1,64}@[^@\s.]+(?:\.[^@\s.]+)+", value):
            raise ValueError("A valid email address is required.")
        return value


class UserRead(APIModel):
    user_id: int
    name: str
    email: str
    created_at: datetime | None = None


class UserUpdate(APIModel):
    name: str | None = Field(default=None, min_length=1, max_length=150)
    email: str | None = Field(default=None, min_length=3, max_length=150)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("Name must not be blank.")
        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip().lower()
        if not re.fullmatch(r"[^@\s]{1,64}@[^@\s.]+(?:\.[^@\s.]+)+", value):
            raise ValueError("A valid email address is required.")
        return value

    @model_validator(mode="after")
    def validate_changes(self):
        if not self.model_fields_set:
            raise ValueError("Provide at least one profile field to update.")
        for field in ("name", "email"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null.")
        return self


class TokenRead(APIModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int


class SubjectCreate(APIModel):
    subject_name: str = Field(min_length=1, max_length=150)
    priority: Literal["low", "medium", "high"] = "medium"

    @field_validator("subject_name")
    @classmethod
    def clean_subject_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Subject name must not be blank.")
        return value


class SubjectUpdate(APIModel):
    subject_name: str | None = Field(default=None, min_length=1, max_length=150)
    priority: Literal["low", "medium", "high"] | None = None

    @field_validator("subject_name")
    @classmethod
    def clean_subject_name(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("Subject name must not be blank.")
        return value

    @model_validator(mode="after")
    def reject_null_non_nullable_fields(self):
        for field in ("subject_name", "priority"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null.")
        return self


class SubjectRead(APIModel):
    subject_id: int
    user_id: int
    subject_name: str
    priority: Literal["low", "medium", "high"]
    created_at: datetime | None = None


class TopicCreate(APIModel):
    topic_name: str = Field(min_length=1, max_length=150)
    estimated_minutes: int = Field(gt=0, le=10080)
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    deadline: date | None = None
    notes: str | None = Field(default=None, max_length=10000)

    @field_validator("topic_name")
    @classmethod
    def clean_topic_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Topic name must not be blank.")
        return value


class TopicUpdate(APIModel):
    topic_name: str | None = Field(default=None, min_length=1, max_length=150)
    estimated_minutes: int | None = Field(default=None, gt=0, le=10080)
    difficulty: Literal["easy", "medium", "hard"] | None = None
    deadline: date | None = None
    notes: str | None = Field(default=None, max_length=10000)

    @field_validator("topic_name")
    @classmethod
    def clean_topic_name(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("Topic name must not be blank.")
        return value

    @model_validator(mode="after")
    def reject_null_non_nullable_fields(self):
        for field in ("topic_name", "estimated_minutes", "difficulty"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null.")
        return self


class TopicRead(APIModel):
    topic_id: int
    subject_id: int
    topic_name: str
    estimated_minutes: int
    difficulty: Literal["easy", "medium", "hard"]
    deadline: date | None = None
    notes: str | None = None


class AvailabilityItem(APIModel):
    day_of_week: Literal[
        "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"
    ]
    start_time: time
    end_time: time
    break_minutes: int = Field(default=10, ge=0, le=120)

    @model_validator(mode="after")
    def validate_time_range(self):
        if self.start_time.tzinfo is not None or self.end_time.tzinfo is not None:
            raise ValueError("Availability times must not include a timezone.")
        if self.start_time >= self.end_time:
            raise ValueError("Availability end time must be after start time.")
        if (
            self.start_time.second
            or self.start_time.microsecond
            or self.end_time.second
            or self.end_time.microsecond
        ):
            raise ValueError("Availability times must use whole minutes.")
        return self


class AvailabilityRead(AvailabilityItem):
    availability_id: int
    user_id: int


class TaskStatusUpdate(APIModel):
    status: Literal["pending", "completed", "missed"]


class QuickTaskCreate(APIModel):
    title: str = Field(min_length=1, max_length=150)
    due_date: date | None = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Task name must not be blank.")
        return value


class QuickTaskStatusUpdate(APIModel):
    status: Literal["pending", "completed"]


class QuickTaskRead(APIModel):
    quick_task_id: int
    user_id: int
    title: str
    due_date: date | None = None
    status: Literal["pending", "completed"]
    completed_at: datetime | None = None
    created_at: datetime | None = None


class TaskRead(APIModel):
    task_id: int
    schedule_id: int
    topic_id: int
    scheduled_date: date
    start_time: time
    end_time: time
    status: Literal["pending", "completed", "missed"]
    completed_at: datetime | None = None
    topic: TopicRead


class ScheduleRead(APIModel):
    schedule_id: int
    user_id: int
    week_start: date
    created_at: datetime | None = None
    status: Literal["active", "completed", "archived"]


class ScheduleDetail(ScheduleRead):
    tasks: list[TaskRead]


class GenerateSchedule(APIModel):
    week_start: date
    replace_existing: bool = False

    @field_validator("week_start")
    @classmethod
    def require_monday(cls, value: date) -> date:
        if value.weekday() != 0:
            raise ValueError("week_start must be a Monday.")
        return value


class PlannerResult(APIModel):
    schedule: ScheduleRead
    tasks: list[TaskRead]
    unplanned_topic_ids: list[int]