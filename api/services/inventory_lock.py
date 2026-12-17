"""Shared inventory protection for a single server process."""

from threading import RLock
from functools import wraps

inventory_lock = RLock()


def synchronized_inventory(function):
    @wraps(function)
    def wrapped(*args, **kwargs):
        with inventory_lock:
            return function(*args, **kwargs)
    return wrapped
