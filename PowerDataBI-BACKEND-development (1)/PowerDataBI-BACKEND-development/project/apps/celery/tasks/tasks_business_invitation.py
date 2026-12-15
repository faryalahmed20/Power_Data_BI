from celery import shared_task
from django.core.mail import send_mail
from django.template.loader import render_to_string
from django.conf import settings
from apps.business.models.business_invitation import BusinessInvitation
import logging
import os

logger = logging.getLogger("django")


@shared_task(
    bind=True, max_retries=3, queue=os.getenv("CELERY_EMAIL_QUEUE_NAME", "email_queue")
)
def send_business_invitation_email_task(self, invitation_id):
    """
    Async task to send business invitation email

    Args:
        invitation_id: ID of the BusinessInvitation instance

    Returns:
        Message indicating success or failure
    """
    try:
        invitation = BusinessInvitation.objects.get(id=invitation_id)

        # Prepare context for email template
        context = {
            "business_name": invitation.business.business_name,
            "role": invitation.role.group.name,
            "invited_by": invitation.invited_by.get_full_name()
            or invitation.invited_by.username,
            "email": invitation.email,
            "registration_url": f"{settings.FRONTEND_URL}/invite/{str(invitation.token)}/",
            "support_email": settings.DEFAULT_FROM_EMAIL,
        }

        # Render email template
        html_message = render_to_string(
            "emails/business_member_invitation_email.html", context
        )

        subject = f"You're invited to join Business:{invitation.business.business_name} on Power Data BI Platform"

        # Send email
        send_mail(
            subject=subject,
            message="",  # Plain text message
            from_email=settings.EMAIL_HOST_USER,
            recipient_list=[invitation.email],
            html_message=html_message,
            fail_silently=False,
        )

        logger.info(
            f"[SEND-INVITATION-EMAIL] Successfully sent invitation email to {invitation.email} "
            f"for business {invitation.business.id}"
        )

        return f"Invitation email sent successfully to {invitation.email}"

    except BusinessInvitation.DoesNotExist:
        logger.error(
            f"[SEND-INVITATION-EMAIL] Invitation with ID {invitation_id} does not exist"
        )
        return f"Invitation with ID {invitation_id} not found"

    except Exception as exc:
        logger.exception(
            f"[SEND-INVITATION-EMAIL] Error sending invitation email for invitation_id {invitation_id}: {str(exc)}"
        )

        # Retry with exponential backoff
        try:
            raise self.retry(exc=exc, countdown=60 * (2**self.request.retries))
        except self.MaxRetriesExceededError:
            logger.error(
                f"[SEND-INVITATION-EMAIL] Max retries exceeded for invitation_id {invitation_id}"
            )
            return f"Failed to send invitation email after multiple retries"
