from apps.celery.tasks.tasks_email import send_template_email_task
import logging

logger = logging.getLogger("django")


def send_template_email(
    subject, template_name, context, recipient_list, text_content=""
):
    logger.info("[SENDING-EMAIL] 📢 utils.py: Calling Celery email task")
    send_template_email_task.delay(
        subject, template_name, context, recipient_list[0], text_content
    )
