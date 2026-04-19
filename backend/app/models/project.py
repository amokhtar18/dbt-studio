from datetime import datetime, timezone

from ..extensions import db


class Project(db.Model):
    __tablename__ = "projects"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(255), nullable=False, unique=True)
    path = db.Column(db.String(1024), nullable=False)
    description = db.Column(db.Text, default="")
    dbt_version = db.Column(db.String(50), default="")
    default_target = db.Column(db.String(100), default="dev")
    default_profile = db.Column(db.String(100), default="")
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    runs = db.relationship("Run", backref="project", lazy="dynamic", cascade="all, delete-orphan")
    schedules = db.relationship(
        "Schedule", backref="project", lazy="dynamic", cascade="all, delete-orphan"
    )

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "path": self.path,
            "description": self.description,
            "dbt_version": self.dbt_version,
            "default_target": self.default_target,
            "default_profile": self.default_profile,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
