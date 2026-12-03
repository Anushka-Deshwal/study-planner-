import os
import unittest
from datetime import date, datetime, time, timedelta

from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from auth import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from routes.planner import generate_schedule, get_schedule, replace_availability
from routes.quick_tasks import (
    create_quick_task,
    delete_quick_task,
    list_quick_tasks,
    update_quick_task_status,
)
from routes.subjects import _get_subject, create_subject, create_topic
from routes.tasks import delete_task, update_task_status
from routes.users import (
    login_user,
    register_user,
    update_current_user_profile,
)
from models import Availability, Base, QuickTask, Schedule, Subject, Task, Topic, User
from schemas import (
    AvailabilityItem,
    GenerateSchedule,
    QuickTaskCreate,
    QuickTaskStatusUpdate,
    SubjectCreate,
    SubjectUpdate,
    TaskStatusUpdate,
    TopicCreate,
    UserCreate,
    UserLogin,
    UserUpdate,
)
from services.scheduler import build_weekly_plan


class BackendTests(unittest.TestCase):
    def setUp(self):
        os.environ["AUTH_SECRET_KEY"] = "test-only-secret-key-with-at-least-32-bytes"
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.session = sessionmaker(bind=self.engine)()

    def tearDown(self):
        self.session.close()
        self.engine.dispose()

    def test_password_hash_and_verification(self):
        stored_hash = hash_password("correct horse battery staple")
        self.assertNotEqual(stored_hash, hash_password("correct horse battery staple"))
        self.assertTrue(verify_password("correct horse battery staple", stored_hash))
        self.assertFalse(verify_password("incorrect password", stored_hash))
        self.assertFalse(verify_password("anything", "not-a-valid-hash"))

    def test_tokens_authenticate_only_existing_user_and_reject_tampering(self):
        user = User(
            name="Ada",
            email="ada@example.com",
            password_hash=hash_password("correct horse battery staple"),
        )
        self.session.add(user)
        self.session.commit()

        token = create_access_token(user.user_id)
        credentials = HTTPAuthorizationCredentials(
            scheme="Bearer", credentials=token
        )
        self.assertEqual(get_current_user(credentials, self.session).user_id, user.user_id)

        header, payload, signature = token.split(".")
        changed_signature = ("A" if signature[0] != "A" else "B") + signature[1:]
        tampered = HTTPAuthorizationCredentials(
            scheme="Bearer",
            credentials=f"{header}.{payload}.{changed_signature}",
        )
        with self.assertRaises(HTTPException) as error:
            get_current_user(tampered, self.session)
        self.assertEqual(error.exception.status_code, 401)

    def test_subjects_are_owned_by_their_user(self):
        first = User(name="Ada", email="ada@example.com", password_hash="hash")
        second = User(name="Grace", email="grace@example.com", password_hash="hash")
        self.session.add_all([first, second])
        self.session.flush()
        subject = Subject(
            user_id=first.user_id, subject_name="Mathematics", priority="high"
        )
        self.session.add(subject)
        self.session.commit()

        with self.assertRaises(HTTPException) as error:
            _get_subject(subject.subject_id, second, self.session)
        self.assertEqual(error.exception.status_code, 404)

    def test_quick_tasks_are_user_scoped_and_can_return_to_pending(self):
        user = User(name="Ada", email="ada@example.com", password_hash="hash")
        other_user = User(name="Grace", email="grace@example.com", password_hash="hash")
        self.session.add_all([user, other_user])
        self.session.commit()

        task = create_quick_task(
            QuickTaskCreate(title="  Review notes  "),
            user,
            self.session,
        )
        self.assertEqual(task.title, "Review notes")
        self.assertEqual(task.status, "pending")
        self.assertIsNone(task.completed_at)
        self.assertEqual([item.quick_task_id for item in list_quick_tasks(user, self.session)],
                         [task.quick_task_id])

        completed = update_quick_task_status(
            task.quick_task_id,
            QuickTaskStatusUpdate(status="completed"),
            user,
            self.session,
        )
        self.assertEqual(completed.status, "completed")
        self.assertIsNotNone(completed.completed_at)

        pending = update_quick_task_status(
            task.quick_task_id,
            QuickTaskStatusUpdate(status="pending"),
            user,
            self.session,
        )
        self.assertEqual(pending.status, "pending")
        self.assertIsNone(pending.completed_at)

        with self.assertRaises(HTTPException) as error:
            update_quick_task_status(
                task.quick_task_id,
                QuickTaskStatusUpdate(status="completed"),
                other_user,
                self.session,
            )
        self.assertEqual(error.exception.status_code, 404)

        delete_quick_task(task.quick_task_id, user, self.session)
        self.assertEqual(
            self.session.query(QuickTask)
            .filter(QuickTask.quick_task_id == task.quick_task_id)
            .count(),
            0,
        )

    def test_account_to_schedule_workflow_and_safe_regeneration(self):
        created_user = register_user(
            UserCreate(
                name="Ada",
                email="ADA@example.com",
                password="correct horse battery staple",
            ),
            self.session,
        )
        login = login_user(
            UserLogin(email="ada@example.com", password="correct horse battery staple"),
            self.session,
        )
        user = get_current_user(
            HTTPAuthorizationCredentials(
                scheme="Bearer", credentials=login.access_token
            ),
            self.session,
        )
        self.assertEqual(user.user_id, created_user.user_id)

        subject = create_subject(
            SubjectCreate(subject_name="Mathematics", priority="high"),
            user,
            self.session,
        )
        create_topic(
            subject.subject_id,
            TopicCreate(topic_name="Algebra", estimated_minutes=70),
            user,
            self.session,
        )
        replace_availability(
            [
                AvailabilityItem(
                    day_of_week="monday",
                    start_time=time(9),
                    end_time=time(12),
                    break_minutes=10,
                )
            ],
            user,
            self.session,
        )

        next_monday = date.today() + timedelta(days=7 - date.today().weekday())
        request = GenerateSchedule(week_start=next_monday)
        result = generate_schedule(request, user, self.session)
        self.assertEqual(len(result.tasks), 2)
        self.assertEqual(result.tasks[0].end_time, time(10))

        with self.assertRaises(HTTPException) as error:
            generate_schedule(request, user, self.session)
        self.assertEqual(error.exception.status_code, 409)

        regenerated = generate_schedule(
            GenerateSchedule(week_start=request.week_start, replace_existing=True),
            user,
            self.session,
        )
        self.assertEqual(regenerated.schedule.status, "active")
        schedule_detail = get_schedule(
            regenerated.schedule.schedule_id, user, self.session
        )
        self.assertEqual(len(schedule_detail.tasks), 2)
        self.assertLessEqual(
            (schedule_detail.tasks[0].scheduled_date, schedule_detail.tasks[0].start_time),
            (schedule_detail.tasks[1].scheduled_date, schedule_detail.tasks[1].start_time),
        )
        statuses = [
            schedule.status
            for schedule in self.session.query(Schedule)
            .filter(Schedule.user_id == created_user.user_id)
            .all()
        ]
        self.assertEqual(sorted(statuses), ["active", "archived"])
        self.assertIsNotNone(
            self.session.query(Subject)
            .filter(Subject.user_id == created_user.user_id)
            .first()
        )

        task = update_task_status(
            regenerated.tasks[0].task_id,
            TaskStatusUpdate(status="completed"),
            user,
            self.session,
        )
        self.assertEqual(task.status, "completed")
        self.assertIsNotNone(task.completed_at)

        task = update_task_status(
            task.task_id,
            TaskStatusUpdate(status="pending"),
            user,
            self.session,
        )
        self.assertEqual(task.status, "pending")
        self.assertIsNone(task.completed_at)

        updated_user = update_current_user_profile(
            UserUpdate(name="Ada Lovelace", email="ada.lovelace@example.com"),
            user,
            self.session,
        )
        self.assertEqual(updated_user.email, "ada.lovelace@example.com")

        other_user = User(
            name="Grace",
            email="grace@example.com",
            password_hash=hash_password("another secure password"),
        )
        self.session.add(other_user)
        self.session.commit()
        with self.assertRaises(HTTPException) as error:
            delete_task(task.task_id, other_user, self.session)
        self.assertEqual(error.exception.status_code, 404)

        delete_task(task.task_id, user, self.session)
        self.assertEqual(
            self.session.query(Task)
            .filter(Task.task_id == task.task_id)
            .count(),
            0,
        )

    def test_input_validation_rejects_bad_week_null_fields_and_overlap_values(self):
        with self.assertRaises(ValueError):
            GenerateSchedule(week_start=date(2026, 12, 3))
        with self.assertRaises(ValueError):
            SubjectUpdate(priority=None)
        with self.assertRaises(ValueError):
            AvailabilityItem(
                day_of_week="monday",
                start_time=time(12),
                end_time=time(11),
            )
        with self.assertRaises(ValueError):
            AvailabilityItem(
                day_of_week="monday",
                start_time=time(9, tzinfo=datetime.now().astimezone().tzinfo),
                end_time=time(10, tzinfo=datetime.now().astimezone().tzinfo),
            )

    def test_weekly_plan_splits_sessions_and_respects_deadlines(self):
        subject = Subject(
            user_id=1,
            subject_name="Mathematics",
            priority="high",
        )
        topic = Topic(
            topic_id=1,
            subject_id=1,
            subject=subject,
            topic_name="Algebra",
            estimated_minutes=70,
            deadline=None,
            difficulty="medium",
        )
        expired_subject = Subject(
            user_id=1,
            subject_name="History",
            priority="low",
        )
        expired_topic = Topic(
            topic_id=2,
            subject_id=2,
            subject=expired_subject,
            topic_name="Ancient history",
            estimated_minutes=30,
            deadline=date(2026, 12, 6),
            difficulty="easy",
        )
        availability = [
            Availability(
                user_id=1,
                day_of_week="monday",
                start_time=time(9),
                end_time=time(11),
                break_minutes=10,
            )
        ]

        planned, unplanned = build_weekly_plan(
            [topic, expired_topic],
            availability,
            date(2026, 12, 7),
            current_time=datetime(2026, 12, 1, 8),
        )

        self.assertEqual([task["topic_id"] for task in planned], [1, 1])
        self.assertEqual(
            [(task["start_time"], task["end_time"]) for task in planned],
            [(time(9), time(10)), (time(10, 10), time(10, 20))],
        )
        self.assertEqual(unplanned, [2])

        today_plan, _ = build_weekly_plan(
            [topic],
            availability,
            date(2026, 12, 7),
            current_time=datetime(2026, 12, 7, 9, 30, 30),
        )
        self.assertEqual(today_plan[0]["start_time"], time(9, 31))


if __name__ == "__main__":
    unittest.main()
