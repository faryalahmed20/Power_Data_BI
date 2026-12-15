import json


def is_valid_json(result):
    if isinstance(result, (dict, list)):
        return True
    if isinstance(result, str):
        try:
            json.loads(result)
            return True
        except json.JSONDecodeError:
            return False
    return False
