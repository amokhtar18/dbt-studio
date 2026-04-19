import os


class BaseConfig:
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-secret-change-in-production")
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL", "sqlite:///dbt_studio.db")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    DBT_PROJECTS_DIR = os.environ.get("DBT_PROJECTS_DIR", os.path.expanduser("~/dbt_projects"))
    ENCRYPTION_KEY = os.environ.get("ENCRYPTION_KEY", "")
    SOCKETIO_MESSAGE_QUEUE = os.environ.get("REDIS_URL", None)
    AUTH_ENABLED = os.environ.get("AUTH_ENABLED", "false").lower() == "true"


class DevelopmentConfig(BaseConfig):
    DEBUG = True
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL", "sqlite:///dbt_studio_dev.db"
    )


class ProductionConfig(BaseConfig):
    DEBUG = False


class TestingConfig(BaseConfig):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    AUTH_ENABLED = False


config_map = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "testing": TestingConfig,
}
