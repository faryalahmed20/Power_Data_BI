import sys
import os
from celery import Celery
from dotenv import load_dotenv

load_dotenv()

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# set default Django settings
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("fyp_backend")

# load settings with CELERY_ namespace
app.config_from_object("django.conf:settings", namespace="CELERY")

# auto-discover tasks in installed apps
app.autodiscover_tasks()
