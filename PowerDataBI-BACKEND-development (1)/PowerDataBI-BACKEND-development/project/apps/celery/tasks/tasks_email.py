from celery import shared_task
from django.template.loader import render_to_string
from django.core.mail import EmailMultiAlternatives
from django.conf import settings
from dotenv import load_dotenv
import os

load_dotenv()


@shared_task(bind=True, queue=os.getenv("CELERY_EMAIL_QUEUE_NAME", "email_queue"))
def send_template_email_task(
    self,
    subject,
    template_name,
    context,
    recipient,
    plain_text="",
):
    print(f"📨 Celery is sending email to: {recipient}")
    html_body = render_to_string(template_name, context)
    email = EmailMultiAlternatives(
        subject=subject,
        body=plain_text,
        from_email=settings.EMAIL_HOST_USER,
        to=[recipient],
    )
    email.attach_alternative(html_body, "text/html")
    email.send()
