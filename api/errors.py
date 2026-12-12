"""Errors that become JSON replies: { "success": false, "message": "..." }."""


class ApiError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status
        self.message = message
