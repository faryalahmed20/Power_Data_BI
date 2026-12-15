import logging

from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .loader import load_dataframe

logger = logging.getLogger(__name__)

COLUMN_KEYS = ("customer", "date", "order", "amount")


class BaseEcommerceView(APIView):
    """GET ...?dataset_id=6  (optional: customer_col, date_col, order_col, amount_col)"""

    permission_classes = [IsAuthenticated]

    def compute(self, request, df, found):
        raise NotImplementedError

    def get(self, request, business_id):
        dataset_id = request.query_params.get("dataset_id")
        if not dataset_id:
            return Response(
                {"success": False, "message": "dataset_id is required"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            df = services.prepare(load_dataframe(business_id, int(dataset_id)))
            overrides = {k: request.query_params.get(f"{k}_col") for k in COLUMN_KEYS}
            found = services.detect_columns(df, overrides)
            data = self.compute(request, df, found)
            data["columns_used"] = found
            return Response({"success": True, "data": data})
        except (ValueError, LookupError, FileNotFoundError) as e:
            return Response(
                {"success": False, "message": str(e)}, status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:  # PermissionDenied is handled by DRF
            if e.__class__.__name__ == "PermissionDenied":
                raise
            logger.exception("[ECOMMERCE] %s", e)
            return Response(
                {"success": False, "message": "Analysis failed", "error": str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class RFMView(BaseEcommerceView):
    def compute(self, request, df, found):
        k = max(2, min(5, int(request.query_params.get("k", 4))))
        return services.rfm_segments(df, found, k)


class ForecastView(BaseEcommerceView):
    def compute(self, request, df, found):
        freq = request.query_params.get("freq", "W").upper()
        if freq not in ("D", "W", "M"):
            raise ValueError("freq must be D, W or M")
        horizon = max(1, min(52, int(request.query_params.get("horizon", 8))))
        return services.sales_forecast(df, found, freq, horizon)
