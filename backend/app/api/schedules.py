import json

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..models.schedule import Schedule
from ..services.scheduler import SchedulerService

bp = Blueprint("schedules", __name__, url_prefix="/api/projects/<int:project_id>/schedules")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/", methods=["GET"])
def list_schedules(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    schedules = Schedule.query.filter_by(project_id=project_id).all()
    return jsonify([s.to_dict() for s in schedules])


@bp.route("/", methods=["POST"])
def create_schedule(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    required = ["name", "cron_expression", "command"]
    for field in required:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 400

    schedule = Schedule(
        project_id=project_id,
        name=data["name"],
        cron_expression=data["cron_expression"],
        command=data["command"],
        selector=data.get("selector", ""),
        flags_json=json.dumps(data.get("flags", {})),
        enabled=data.get("enabled", True),
    )
    db.session.add(schedule)
    db.session.commit()

    if schedule.enabled:
        SchedulerService.add_job(schedule)

    return jsonify(schedule.to_dict()), 201


@bp.route("/<int:schedule_id>", methods=["GET"])
def get_schedule(project_id, schedule_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    schedule = db.session.get(Schedule, schedule_id)
    if not schedule or schedule.project_id != project_id:
        return jsonify({"error": "Schedule not found"}), 404
    return jsonify(schedule.to_dict())


@bp.route("/<int:schedule_id>", methods=["PUT"])
def update_schedule(project_id, schedule_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    schedule = db.session.get(Schedule, schedule_id)
    if not schedule or schedule.project_id != project_id:
        return jsonify({"error": "Schedule not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    if data.get("name"):
        schedule.name = data["name"]
    if data.get("cron_expression"):
        schedule.cron_expression = data["cron_expression"]
    if data.get("command"):
        schedule.command = data["command"]
    if "selector" in data:
        schedule.selector = data["selector"]
    if "flags" in data:
        schedule.flags_json = json.dumps(data["flags"])
    if "enabled" in data:
        schedule.enabled = data["enabled"]

    db.session.commit()
    SchedulerService.update_job(schedule_id, schedule)
    return jsonify(schedule.to_dict())


@bp.route("/<int:schedule_id>", methods=["DELETE"])
def delete_schedule(project_id, schedule_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    schedule = db.session.get(Schedule, schedule_id)
    if not schedule or schedule.project_id != project_id:
        return jsonify({"error": "Schedule not found"}), 404

    SchedulerService.remove_job(schedule_id)
    db.session.delete(schedule)
    db.session.commit()
    return jsonify({"message": "Schedule deleted"})


@bp.route("/<int:schedule_id>/toggle", methods=["POST"])
def toggle_schedule(project_id, schedule_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    schedule = db.session.get(Schedule, schedule_id)
    if not schedule or schedule.project_id != project_id:
        return jsonify({"error": "Schedule not found"}), 404

    schedule.enabled = not schedule.enabled
    db.session.commit()

    if schedule.enabled:
        SchedulerService.resume_job(schedule_id)
        SchedulerService.add_job(schedule)
    else:
        SchedulerService.pause_job(schedule_id)

    return jsonify(schedule.to_dict())
