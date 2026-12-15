def extract_validation_error_message(e):
    if isinstance(e.detail, dict):
        return next(iter(e.detail.values()))[0]
