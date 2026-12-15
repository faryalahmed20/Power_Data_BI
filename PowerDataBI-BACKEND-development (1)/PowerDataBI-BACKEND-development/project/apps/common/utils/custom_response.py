from rest_framework.response import Response
from rest_framework import status


class CustomResponse:
    @staticmethod
    def success_response(
        status=status.HTTP_200_OK, success=True, message=None, data=None
    ):

        return Response(
            {"success": success, "message": message, "data": data}, status=status
        )

    @staticmethod
    def error_response(
        status=status.HTTP_400_BAD_REQUEST, success=False, message=None, error=None
    ):

        return Response(
            {
                "success": success,
                "message": message,
                "error": error,
            },
            status=status,
        )
