import json
from datetime import datetime, timezone

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

from ..extensions import db
from ..models.schedule import Schedule


class SchedulerService:
    _scheduler = None
    _app = None

    @classmethod
    def init_app(cls, app):
        cls._app = app
        cls._scheduler = BackgroundScheduler()
        cls._scheduler.start()

        with app.app_context():
            schedules = Schedule.query.filter_by(enabled=True).all()
            for schedule in schedules:
                cls._add_scheduler_job(schedule)

    @classmethod
    def start(cls):
        if cls._scheduler and not cls._scheduler.running:
            cls._scheduler.start()

    @classmethod
    def shutdown(cls):
        if cls._scheduler and cls._scheduler.running:
            cls._scheduler.shutdown(wait=False)

    @classmethod
    def add_job(cls, schedule):
        cls._add_scheduler_job(schedule)
        return True

    @classmethod
    def _add_scheduler_job(cls, schedule):
        if not cls._scheduler:
            return
        job_id = f"schedule_{schedule.id}"
        try:
            trigger = CronTrigger.from_crontab(schedule.cron_expression)
        except ValueError:
            return

        cls._scheduler.add_job(
            cls._execute_scheduled_run,
            trigger=trigger,
            id=job_id,
            replace_existing=True,
            args=[schedule.id],
        )

    @classmethod
    def _execute_scheduled_run(cls, schedule_id):
        if not cls._app:
            return
        with cls._app.app_context():
            from ..services.dbt_runner import DbtRunnerService

            schedule = db.session.get(Schedule, schedule_id)
            if not schedule or not schedule.enabled:
                return

            flags = json.loads(schedule.flags_json) if schedule.flags_json else {}
            DbtRunnerService.run_async(
                project_id=schedule.project_id,
                command=schedule.command,
                args=None,
                triggered_by="schedule",
                selector=schedule.selector,
                flags=flags,
            )

            schedule.last_run_at = datetime.now(timezone.utc)
            job = cls._scheduler.get_job(f"schedule_{schedule_id}")
            if job:
                schedule.next_run_at = job.next_run_time
            db.session.commit()

    @classmethod
    def remove_job(cls, schedule_id):
        if not cls._scheduler:
            return
        job_id = f"schedule_{schedule_id}"
        try:
            cls._scheduler.remove_job(job_id)
        except Exception:
            pass

    @classmethod
    def update_job(cls, schedule_id, schedule):
        cls.remove_job(schedule_id)
        if schedule.enabled:
            cls._add_scheduler_job(schedule)

    @classmethod
    def get_jobs(cls):
        if not cls._scheduler:
            return []
        jobs = cls._scheduler.get_jobs()
        return [
            {
                "id": job.id,
                "name": job.name,
                "next_run_time": job.next_run_time.isoformat() if job.next_run_time else None,
            }
            for job in jobs
        ]

    @classmethod
    def pause_job(cls, schedule_id):
        if not cls._scheduler:
            return
        job_id = f"schedule_{schedule_id}"
        try:
            cls._scheduler.pause_job(job_id)
        except Exception:
            pass

    @classmethod
    def resume_job(cls, schedule_id):
        if not cls._scheduler:
            return
        job_id = f"schedule_{schedule_id}"
        try:
            cls._scheduler.resume_job(job_id)
        except Exception:
            pass
