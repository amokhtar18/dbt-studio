from datetime import datetime, timezone

from ..extensions import db


class Run(db.Model):
    __tablename__ = "runs"

    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(db.Integer, db.ForeignKey("projects.id"), nullable=False)
    command = db.Column(db.String(500), nullable=False)
    status = db.Column(
        db.String(20), nullable=False, default="pending"
    )  # pending, running, success, error, cancelled
    started_at = db.Column(db.DateTime)
    completed_at = db.Column(db.DateTime)
    log_text = db.Column(db.Text, default="")
    results_json = db.Column(db.Text, default="")
    triggered_by = db.Column(db.String(50), default="manual")  # manual, schedule
    selector = db.Column(db.String(500), default="")
    flags_json = db.Column(db.Text, default="{}")

    def to_dict(self):
        return {
            "id": self.id,
            "project_id": self.project_id,
            "command": self.command,
            "status": self.status,
            "started_at": self.started_at.isoformat() if self.started_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "log_text": self.log_text,
            "results_json": self.results_json,
            "triggered_by": self.triggered_by,
            "selector": self.selector,
            "flags_json": self.flags_json,
        }

    def set_running(self):
        self.status = "running"
        self.started_at = datetime.now(timezone.utc)

    def set_complete(self, success=True):
        self.status = "success" if success else "error"
        self.completed_at = datetime.now(timezone.utc)

    def set_cancelled(self):
        self.status = "cancelled"
        self.completed_at = datetime.now(timezone.utc)
