import os

from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS

from .config import config_map
from .extensions import db, login_manager, migrate, socketio


def create_app(config_name=None):
    if config_name is None:
        config_name = os.environ.get("FLASK_ENV", "development")

    app = Flask(__name__, static_folder=None)
    app.url_map.strict_slashes = False
    app.config.from_object(config_map.get(config_name, config_map["development"]))

    os.makedirs(app.config["DBT_PROJECTS_DIR"], exist_ok=True)

    db.init_app(app)
    migrate.init_app(app, db)
    login_manager.init_app(app)
    login_manager.login_view = "auth.login"

    with app.app_context():
        db.create_all()

    CORS(app, resources={r"/api/*": {"origins": "*"}})

    socketio.init_app(
        app,
        cors_allowed_origins="*",
        message_queue=app.config.get("SOCKETIO_MESSAGE_QUEUE"),
        async_mode="eventlet" if not app.config.get("TESTING") else "threading",
    )

    from .models.user import User

    @login_manager.user_loader
    def load_user(user_id):
        return db.session.get(User, int(user_id))

    from .api import register_blueprints

    register_blueprints(app)

    from .sockets import register_socket_events

    register_socket_events(socketio)

    frontend_dist = os.path.join(os.path.dirname(os.path.dirname(__file__)), "..", "frontend", "dist")

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_frontend(path):
        abs_dist = os.path.abspath(frontend_dist)
        if path and os.path.exists(os.path.join(abs_dist, path)):
            return send_from_directory(abs_dist, path)
        index_path = os.path.join(abs_dist, "index.html")
        if os.path.exists(index_path):
            return send_from_directory(abs_dist, "index.html")
        return jsonify({"message": "dbt-studio API is running", "docs": "/api/"}), 200

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Not found"}), 404

    @app.errorhandler(500)
    def internal_error(e):
        return jsonify({"error": "Internal server error"}), 500

    @app.errorhandler(400)
    def bad_request(e):
        return jsonify({"error": str(e)}), 400

    with app.app_context():
        db.create_all()

    return app
