from .analyses import bp as analyses_bp
from .connections import bp as connections_bp
from .docs import bp as docs_bp
from .explorer import bp as explorer_bp
from .exposures import bp as exposures_bp
from .git import bp as git_bp
from .governance import bp as governance_bp
from .macros import bp as macros_bp
from .metrics import bp as metrics_bp
from .models import bp as models_bp
from .projects import bp as projects_bp
from .runs import bp as runs_bp
from .schedules import bp as schedules_bp
from .seeds import bp as seeds_bp
from .settings import bp as settings_bp
from .snapshots import bp as snapshots_bp
from .sources import bp as sources_bp
from .tests import bp as tests_bp


def register_blueprints(app):
    app.register_blueprint(projects_bp)
    app.register_blueprint(models_bp)
    app.register_blueprint(tests_bp)
    app.register_blueprint(sources_bp)
    app.register_blueprint(seeds_bp)
    app.register_blueprint(snapshots_bp)
    app.register_blueprint(macros_bp)
    app.register_blueprint(analyses_bp)
    app.register_blueprint(exposures_bp)
    app.register_blueprint(metrics_bp)
    app.register_blueprint(docs_bp)
    app.register_blueprint(runs_bp)
    app.register_blueprint(explorer_bp)
    app.register_blueprint(governance_bp)
    app.register_blueprint(git_bp)
    app.register_blueprint(schedules_bp)
    app.register_blueprint(settings_bp)
    app.register_blueprint(connections_bp)
