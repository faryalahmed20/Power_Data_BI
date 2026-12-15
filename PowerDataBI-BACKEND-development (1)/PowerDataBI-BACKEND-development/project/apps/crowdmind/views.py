import logging

from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.business.permissions import IsBusinessMember
from apps.ecommerce.loader import load_dataframe

from .services import analyze_dataset

logger = logging.getLogger(__name__)


class CrowdMindAnalyzeView(APIView):
    permission_classes = [IsAuthenticated, IsBusinessMember]

    def post(self, request, business_id):
        dataset_id = request.data.get("dataset_id")
        if not dataset_id:
            return Response(
                {"success": False, "message": "dataset_id is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            frame = load_dataframe(int(business_id), int(dataset_id))
            data = analyze_dataset(
                frame=frame,
                overrides=request.data.get("columns") or {},
                horizon_days=request.data.get("horizon_days", 30),
                clusters=request.data.get("clusters", 4),
                synthetic_count=request.data.get("synthetic_count", 10),
                virtual_customer_count=request.data.get("virtual_customer_count"),
                budget=request.data.get("budget", 100000),
                channel_roas=request.data.get("channel_roas") or {},
            )
            return Response({"success": True, "data": data})
        except (ValueError, LookupError, FileNotFoundError, TypeError) as exc:
            return Response(
                {"success": False, "message": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except Exception as exc:
            if exc.__class__.__name__ == "PermissionDenied":
                raise
            logger.exception("[CROWDMIND] Analysis failed: %s", exc)
            return Response(
                {"success": False, "message": "CrowdMind analysis failed. Check the backend logs."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
