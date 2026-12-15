from pathlib import Path
from datetime import timedelta
import logging.config
from datetime import datetime
import os
import sys
from dotenv import load_dotenv
from kombu import Queue
import coloredlogs

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR.parent / ".env", override=False)

BASE_DIRECTORY = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

MEDIA_ROOT = os.path.join(BASE_DIR.parent, "data")
MEDIA_URL = "/data/"


STATIC_URL = "/static/"
STATIC_ROOT = os.path.join(BASE_DIR, "static/")

DEBUG = os.getenv("DEBUG", "False").lower() in ("true", "1", "t")

if not DEBUG:
    STATICFILES_STORAGE = "whitenoise.storage.CompressedManifestStaticFilesStorage"
# Quick-start development settings - unsuitable for production
# See https://docs.djangoproject.com/en/5.2/howto/deployment/checklist/


SECRET_KEY = os.getenv(
    "SECRET_KEY",
    default="django-insecure-*w@95&u)2c+=kzs78w--ri(@mk7lq-t2-_$b-4qe!8jqw6#raa",
)

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")

ENCRYPTION_KEY = b"lz5DSIYwcCMlOQIOw0Pc2b11eO_7zvkBE2U5c5EOgFY="

# SECURITY WARNING: don't run with debug turned on in production!
#DEBUG = os.getenv("DEBUG", default=False)


def _csv_env(name, default):
    value = os.getenv(name, default)
    return [item.strip() for item in value.split(",") if item.strip()]


# ALLOWED_HOSTS = ["35.176.149.207", "localhost", "127.0.0.1"]
ALLOWED_HOSTS = _csv_env("ALLOWED_HOSTS", "127.0.0.1,localhost,.ngrok-free.app")
CSRF_TRUSTED_ORIGINS = _csv_env(
    "CSRF_TRUSTED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)

# Application definition

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party apps
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "django_filters",
    "django_extensions",
]

EXTERNAL_APPS = [
    # Add your external apps here
    "apps.authentication",
    "apps.api_gateway",
    "apps.common",
    "apps.users",
    "apps.business",
    "apps.dataset",
    "apps.dashboard",
    "apps.crowdmind",
]

INSTALLED_APPS += EXTERNAL_APPS

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.security.SecurityMiddleware",
]

if not DEBUG:
    MIDDLEWARE.append("whitenoise.middleware.WhiteNoiseMiddleware")

MIDDLEWARE.extend(
    [
        "django.contrib.sessions.middleware.SessionMiddleware",
        "django.middleware.common.CommonMiddleware",
        "django.middleware.csrf.CsrfViewMiddleware",
        "django.contrib.auth.middleware.AuthenticationMiddleware",
        "django.contrib.messages.middleware.MessageMiddleware",
        "django.middleware.clickjacking.XFrameOptionsMiddleware",
    ]
)


# CORS settings
CORS_ALLOWED_ORIGINS = _csv_env(
    "CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)
CORS_ALLOWED_ORIGIN_REGEXES = _csv_env("CORS_ALLOWED_ORIGIN_REGEXES", "")

CORS_ALLOW_METHODS = [
    "DELETE",
    "GET",
    "OPTIONS",
    "PATCH",
    "POST",
    "PUT",
]

# Optional: If you need to allow credentials (cookies, authorization headers)
CORS_ALLOW_CREDENTIALS = True

# Optional: If you need to allow specific headers
CORS_ALLOW_HEADERS = [
    "accept",
    "accept-encoding",
    "authorization",
    "content-type",
    "dnt",
    "ngrok-skip-browser-warning",
    "origin",
    "user-agent",
    "x-csrftoken",
    "x-requested-with",
]

ROOT_URLCONF = "config.urls"


WSGI_APPLICATION = "config.wsgi.application"

# Database
# https://docs.djangoproject.com/en/5.2/ref/settings/#databases

# ------------------- DATABASE CONFIGURATIONS --------------------

# # DATABASES = {
# #     "default": {
# #         "ENGINE": "django.db.backends.sqlite3",
# #         "NAME": BASE_DIR / "FYP_DATABASE.sqlite3",
# #         "OPTIONS": {
# #             # Wait up to 30s for write lock — prevents "database is locked"
# #             # when Celery workers and web requests write concurrently.
# #             "timeout": 30,
# #         },
# #     }
# # }

# DATABASES = {
#     "default": {
#         "ENGINE": "django.db.backends.postgresql_psycopg2",
#         "NAME": os.getenv("POSTGRES_DB", "FYP"),  # Database name
#         "USER": os.getenv("POSTGRES_USER", "fyp"),  # Database user
#         "PASSWORD": os.getenv("POSTGRES_PASSWORD", "fyp"),  # Database password
#         "HOST": os.getenv("DB_HOST", "localhost"),  # The service name in docker-compose
#         "PORT": os.getenv("DB_PORT", ""),
#     }
# }

if os.getenv("RAILWAY_ENVIRONMENT"):
    import dj_database_url

    DATABASES = {
        "default": dj_database_url.parse(
            os.environ["DATABASE_URL"],
            conn_max_age=60,
            ssl_require=True,
        )
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "FYP_DATABASE.sqlite3",
            "OPTIONS": {
                "timeout": 30,
            },
        }
    }


# Password validation
# https://docs.djangoproject.com/en/5.2/ref/settings/#auth-password-validators

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]


# Internationalization
# https://docs.djangoproject.com/en/5.2/topics/i18n/

LANGUAGE_CODE = "en-us"

TIME_ZONE = "UTC"

USE_I18N = True

USE_TZ = True

AUTH_USER_MODEL = "users.User"
# Static files (CSS, JavaScript, Images)
# https://docs.djangoproject.com/en/5.2/howto/static-files/


# Default primary key field type
# https://docs.djangoproject.com/en/5.2/ref/settings/#default-auto-field

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

# ------------------ REST FRAMEWORK CONFIGURATIONS --------------------

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    # "DEFAULT_PERMISSION_CLASSES": ("app.permissions.ForcePasswordChangePermission",),
    # "DEFAULT_FILTER_BACKENDS": [
    #     "rest_framework.filters.SearchFilter",
    #     "rest_framework.filters.OrderingFilter",
    # ],
}


# ------------------ SIMPLE JWT CONFIGURATIONS --------------------
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(weeks=4),
    "REFRESH_TOKEN_LIFETIME": timedelta(weeks=5),
    "ROTATE_REFRESH_TOKENS": False,
    "BLACKLIST_AFTER_ROTATION": False,
    "UPDATE_LAST_LOGIN": False,
}


# ------------- TEMPLATE CONFIGURATIONS --------------------

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]


# ------------------ EMAIL CONFIGURATIONS --------------------

EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
EMAIL_HOST = "smtp.gmail.com"  # For Gmail
EMAIL_PORT = 587
EMAIL_USE_TLS = True
EMAIL_HOST_USER = os.getenv("FROM_EMAIL")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_PASSWORD")


# ------------------ LOGGING CONFIGURATIONS --------------------

LOGGING_CONFIG = None  # Disable Django's default logging config
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO")  # Default to DEBUG if not set

BASE_LOG_DIR = os.path.join(BASE_DIR.parent, "logs")


# Function to generate log directory and filename dynamically
def get_log_directory():
    date_str = datetime.now().strftime("%Y-%m-%d")
    log_dir = os.path.join(BASE_LOG_DIR, date_str)  # Create folder per date
    if not os.path.exists(log_dir):
        os.makedirs(log_dir)
    return log_dir


def get_log_filename():
    return os.path.join(get_log_directory(), "log.log")  # Single log file per day


LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "verbose": {
            "format": "{asctime} | {levelname} | {name} | {message}",
            "style": "{",
        },
    },
    "handlers": {
        "rotating_file": {
            "level": LOG_LEVEL,
            "class": "logging.handlers.RotatingFileHandler",
            "filename": get_log_filename(),
            "maxBytes": 50 * 1024 * 1024,  # 50MB per file
            "backupCount": 10,  # Keep 10 old files
            "formatter": "verbose",
            "encoding": "utf-8",
        },
    },
    "root": {
        "handlers": ["rotating_file"],
        "level": LOG_LEVEL,
    },
    "loggers": {
        "django": {
            "handlers": ["rotating_file"],
            "level": LOG_LEVEL,
            "propagate": True,
        },
        "django.server": {
            "handlers": ["rotating_file"],
            "level": LOG_LEVEL,
            "propagate": False,
        },
    },
}

# Apply logging config
logging.config.dictConfig(LOGGING)

# Add colored logs for console (only once, no duplicates)
coloredlogs.install(
    level=LOG_LEVEL,
    fmt="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)


# ------------------ CELERY CONFIGURATIONS --------------------

# CELERY_BROKER_URL = "amqp://localhost"
# CELERY_RESULT_BACKEND = 'django-db'
CELERY_BEAT_SCHEDULER = "django_celery_beat.schedulers.DatabaseScheduler"


# Load values from env
CELERY_BROKER_URL = os.environ.get(
    "CELERY_BROKER_URL", "amqp://guest:guest@localhost:5672//"
)
CELERY_RESULT_BACKEND = os.environ.get("CELERY_RESULT_BACKEND", "rpc://")

# Persistence settings
CELERY_TASK_ACKS_LATE = os.environ.get("CELERY_TASK_ACKS_LATE", "True") == "True"
CELERY_ACKS_LATE = os.environ.get("CELERY_TASK_ACKS_LATE", "True") == "True"
CELERY_TASK_DEFAULT_DELIVERY_MODE = os.environ.get(
    "CELERY_TASK_DEFAULT_DELIVERY_MODE", "persistent"
)

# Optional: Retry config
CELERY_BROKER_TRANSPORT_OPTIONS = {
    "max_retries": int(os.environ.get("CELERY_BROKER_MAX_RETRIES", 3)),
    "interval_start": float(os.environ.get("CELERY_BROKER_INTERVAL_START", 0)),
    "interval_step": float(os.environ.get("CELERY_BROKER_INTERVAL_STEP", 0.2)),
    "interval_max": float(os.environ.get("CELERY_BROKER_INTERVAL_MAX", 0.5)),
}

# Queue configuration - Separate queue for each task type
CELERY_TASK_QUEUES = (
    # Default queue for general tasks
    Queue("default", durable=True),
    # Email notifications queue
    Queue(os.environ.get("CELERY_EMAIL_QUEUE_NAME", "email_queue"), durable=True),
    # Dataset ingestion queue (CPU/IO intensive)
    Queue("ingestion_queue", durable=True),
    # Visualization generation queue (LLM/AI tasks)
    Queue("visualization_queue", durable=True),
)

# Default queue for tasks without explicit routing
CELERY_TASK_DEFAULT_QUEUE = "default"

# Task routing - Map specific tasks to their dedicated queues
CELERY_TASK_ROUTES = {
    # Dataset ingestion tasks
    "apps.dataset.tasks.trigger_dataset_ingestion_task": {
        "queue": "ingestion_queue",
        "routing_key": "ingestion.dataset",
    },
    # Dataset suggestion generation tasks
    "apps.dataset.tasks.generate_dataset_suggestions_task": {
        "queue": "visualization_queue",
        "routing_key": "visualization.suggestions",
    },
    # Visualization generation tasks
    "apps.dashboard.tasks.generate_visualization_task": {
        "queue": "visualization_queue",
        "routing_key": "visualization.generate",
    },
    # Email tasks (if you have them)
    # "apps.notifications.tasks.send_email_task": {
    #     "queue": "email_queue",
    #     "routing_key": "email.send",
    # },
}

# Worker prefetch settings (how many tasks a worker fetches at once)
# Lower values = better distribution, higher values = better throughput
CELERY_WORKER_PREFETCH_MULTIPLIER = int(
    os.environ.get("CELERY_WORKER_PREFETCH_MULTIPLIER", 1)
)

# Task time limits (prevent hanging tasks)
CELERY_TASK_TIME_LIMIT = int(
    os.environ.get("CELERY_TASK_TIME_LIMIT", 1800)
)  # 30 minutes hard limit
CELERY_TASK_SOFT_TIME_LIMIT = int(
    os.environ.get("CELERY_TASK_SOFT_TIME_LIMIT", 1500)
)  # 25 minutes soft limit

# CELERY_TASK_ALWAYS_EAGER = True
# CELERY_TASK_EAGER_PROPAGATES = True