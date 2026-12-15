# from apps.celery.tasks.notification_task import send_notification_task

# import logging

# logger = logging.getLogger(__name__)


# def send_notification(
#     sender,
#     title,
#     message,
#     recipient_list,
#     notification_type="info",
#     target_url=None,
# ):
#     try:
#         kwargs = {
#             "sender_id": sender.id,
#             "recipient_ids": recipient_list,
#             "title": title,
#             "message": message,
#             "notification_type": notification_type,
#             "target_url": target_url,
#         }

#         logger.info(
#             f"[SEND-NOTIFICATION] Sending notification from {sender.id} to {recipient_list}"
#         )
#         return send_notification_task.apply_async(kwargs=kwargs)

#     except Exception as e:
#         logger.error(f"[SEND-NOTIFICATION] Error while sending notification: {e}")
