"""A small schema checker, so the data saved through the API always has the right shape.

Each model lists its fields with Field(...). check() cleans the input (types, trimming, defaults,
unknown fields dropped) and collects every problem into one 400 error, for example:
    RoomListing validation failed: baseRate: Path `baseRate` (0) is less than minimum allowed value (1).
"""
from datetime import datetime, timezone
import math

from bson import ObjectId

from database import is_object_id
from errors import ApiError

_EMPTY = object()


class Field:
    def __init__(self, kind, required=False, default=_EMPTY, enum=None, min=None, max=None, maxlength=None,
                 trim=False, lower=False, upper=False, integer=False, match=None, of=None, fields=None, message=None):
        self.kind = kind          # str, float, bool, datetime, ObjectId, list, dict
        self.required = required
        self.default = default
        self.enum = enum
        self.min, self.max, self.maxlength = min, max, maxlength
        self.trim, self.lower, self.upper = trim, lower, upper
        self.integer = integer    # whole numbers only
        self.match = match        # (compiled regex, message)
        self.of = of              # list items: a Field, or a dict of Fields for objects
        self.fields = fields      # dict: Fields of a nested object
        self.message = message    # custom "required" message for lists


class _Cast(Exception):
    pass


def _number(value):
    if isinstance(value, bool):
        raise _Cast()

    if isinstance(value, (int, float)):
        n = value
    elif isinstance(value, str) and value.strip():
        n = float(value)
    else:
        raise _Cast()

    if isinstance(n, int):
        if not -(2**63) <= n < 2**63:
            raise _Cast()
        return n

    if not math.isfinite(n):
        raise _Cast()

    if n.is_integer():
        if not -(2**63) <= n < 2**63:
            raise _Cast()
        return int(n)

    return n


def _cast(field, value):
    kind = field.kind
    if kind is str:
        if isinstance(value, (dict, list)):
            raise _Cast()
        text = str(value).lower() if isinstance(value, bool) else str(value)
        if field.trim:
            text = text.strip()
        if field.lower:
            text = text.lower()
        if field.upper:
            text = text.upper()
        return text
    if kind is float:
        try:
            return _number(value)
        except (ValueError, _Cast):
            raise _Cast()
    if kind is bool:
        if value in (True, "true", 1, "1", "yes"):
            return True
        if value in (False, "false", 0, "0", "no"):
            return False
        raise _Cast()
    if kind is datetime:
        if isinstance(value, datetime):
            return value
        try:
            t = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        except ValueError:
            raise _Cast()
        return t if t.tzinfo else t.replace(tzinfo=timezone.utc)
    if kind is ObjectId:
        if is_object_id(value):
            return ObjectId(str(value))
        raise _Cast()
    return value


def _check_value(field, path, value, errors):
    """Returns the cleaned value, adding problems to errors."""
    if field.kind is list:
        items = value if isinstance(value, list) else [value]
        cleaned = []
        for i, item in enumerate(items):
            if isinstance(field.of, dict):
                if not isinstance(item, dict):
                    errors.append((f"{path}.{i}", f'Cast to Embedded failed for value "{item}" at path "{path}"'))
                    continue
                cleaned.append(_check_object(field.of, item, errors, f"{path}.{i}."))
            else:
                cleaned.append(_check_value(field.of, f"{path}.{i}", item, errors))
        return cleaned
    if field.kind is dict:
        return _check_object(field.fields, value if isinstance(value, dict) else {}, errors, f"{path}.")

    try:
        value = _cast(field, value)
    except _Cast:
        name = {str: "string", float: "Number", bool: "Boolean", datetime: "date", ObjectId: "ObjectId"}.get(field.kind, "value")
        errors.append((path, f'Cast to {name} failed for value "{value}" (type {type(value).__name__}) at path "{path}"'))
        return value

    if field.enum is not None and value not in field.enum:
        errors.append((path, f"`{value}` is not a valid enum value for path `{path}`."))
    if field.kind is float:
        if field.min is not None and value < field.min:
            errors.append((path, f"Path `{path}` ({value}) is less than minimum allowed value ({field.min})."))
        if field.max is not None and value > field.max:
            errors.append((path, f"Path `{path}` ({value}) is more than maximum allowed value ({field.max})."))
        if field.integer and value != int(value):
            errors.append((path, f"Validator failed for path `{path}` with value `{value}`"))
    if field.kind is str:
        if field.maxlength is not None and len(value) > field.maxlength:
            errors.append((path, f"Path `{path}` (`{value}`) is longer than the maximum allowed length ({field.maxlength})."))
        if field.match is not None and value and not field.match[0].search(value):
            errors.append((path, field.match[1]))
    return value


def _check_object(fields, data, errors, prefix=""):
    out = {}
    for name, field in fields.items():
        path = prefix + name
        value = data.get(name, _EMPTY)
        if value is None:
            value = _EMPTY
        if value is _EMPTY:
            if field.default is not _EMPTY:
                out[name] = field.default() if callable(field.default) else field.default
            elif field.kind is dict:
                nested = _check_object(field.fields, {}, errors, path + ".")
                if nested:
                    out[name] = nested
            elif field.kind is list:
                out[name] = []
            if field.required and field.kind is not list:
                errors.append((path, f"Path `{path}` is required."))
            if field.required and field.kind is list:
                errors.append((path, field.message or f"Path `{path}` is required."))
            continue
        cleaned = _check_value(field, path, value, errors)
        if field.required and (cleaned == "" or (field.kind is list and not cleaned)):
            errors.append((path, field.message or f"Path `{path}` is required."))
        if field.kind is dict and not cleaned:
            continue  # empty objects are not stored
        out[name] = cleaned
    return out


def check(model_name, fields, data):
    """Cleans `data` against `fields`, or raises a 400 error that lists every problem."""
    errors = []
    cleaned = _check_object(fields, data or {}, errors)
    if errors:
        raise ApiError(400, f"{model_name} validation failed: " + ", ".join(f"{path}: {msg}" for path, msg in errors))
    return cleaned
