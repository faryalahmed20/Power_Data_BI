from datetime import datetime


def validate_month_and_year_query_params(month, year):
    try:
        month = int(month)
        year = int(year)
        if not (1 <= month <= 12):
            raise ValueError("Month must be between 1 and 12.")
        if year < 1970 or year > datetime.today().year:
            raise ValueError("Year must be between 1970 and current year.")
        return month, year
    except ValueError as e:
        raise
