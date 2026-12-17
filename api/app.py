"""GhurboDesh: the API and the website on one address, http://localhost:5000.

    python run.py          start everything (database included), the usual way
    python app.py          only this web server, for a MongoDB that is already running (MONGO_URI in .env)
"""
import json

from flask import Flask, jsonify, request, send_from_directory
from flask.json.provider import DefaultJSONProvider
from pymongo.errors import DuplicateKeyError
from werkzeug.exceptions import HTTPException

import config
import database
from auth import STAFF, check_signed_in
from errors import ApiError
from services.staff import guard
from routes import admin, auth, bookings, cart, checkin, desk, emails, frontdesk, hotels, payment, reviews, rooms, souvenirs, staff, users, wishlist


class JSON(DefaultJSONProvider):
    """JSON replies: ids as strings, dates as ISO text, Bangla text and dashes kept as they are."""

    def dumps(self, obj, **kwargs):
        return json.dumps(database.plain(obj), ensure_ascii=False, separators=(",", ":"))


def signed_in(blueprint, *roles):
    """Every route of this blueprint needs a signed-in account (with one of these roles, if given)."""
    def check():
        if request.method != "OPTIONS":  # browsers ask "may I?" without a token first
            check_signed_in(*roles)

    blueprint.before_request(check)
    return blueprint


def create_app():
    app = Flask(__name__, static_folder=None)
    app.json = JSON(app)
    app.url_map.strict_slashes = False  # /api/hotels/ works like /api/hotels

    @app.after_request
    def allow_other_origins(response):  # the website can also run on its own dev server (npm run dev)
        response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
        return response

    # Sign in and register (JWT)
    app.register_blueprint(auth.bp, url_prefix="/api/auth")
    # Feature 01: Front-Desk Check-In (hotel staff)
    app.register_blueprint(guard(signed_in(frontdesk.bp, *STAFF)), url_prefix="/api/frontdesk")
    app.register_blueprint(guard(signed_in(checkin.bp, *STAFF)), url_prefix="/api/checkin")  # check-in by 6-digit confirmation code
    app.register_blueprint(guard(signed_in(desk.bp, *STAFF)), url_prefix="/api/desk")  # tools for each staff role
    # Staff Account Delegation: hotel managers create front-desk accounts for their hotels
    app.register_blueprint(signed_in(staff.bp, "hotel_manager", "admin"), url_prefix="/api/staff")
    # Feature 02: Side-by-Side Hotel Comparison
    app.register_blueprint(hotels.bp, url_prefix="/api/hotels")
    # Hotel Approval Portal (Tourism Board admins)
    app.register_blueprint(signed_in(admin.bp, "admin"), url_prefix="/api/admin")
    # Demo Payment Gateway & Receipts, Verified Guest Reviews
    app.register_blueprint(signed_in(payment.bp), url_prefix="/api/payment")
    app.register_blueprint(signed_in(bookings.bp), url_prefix="/api/bookings")
    app.register_blueprint(reviews.bp, url_prefix="/api/reviews")
    # Property & Room Listings, Local Souvenir Storefront
    app.register_blueprint(rooms.bp, url_prefix="/api/rooms")
    app.register_blueprint(souvenirs.bp, url_prefix="/api/souvenirs")
    app.register_blueprint(signed_in(cart.bp), url_prefix="/api/cart")
    from routes import souvenir_orders
    app.register_blueprint(signed_in(souvenir_orders.bp), url_prefix="/api/souvenir-orders")
    # AI Travel Assistant - GhurboBot
    from routes import ghurbobot
    app.register_blueprint(
        signed_in(ghurbobot.bp),
        url_prefix="/api/ghurbobot"
    )

    # Occupancy & Availability Calendar
    from routes import occupancy
    app.register_blueprint(
        signed_in(occupancy.bp, "hotel_manager", "admin"),
        url_prefix="/api/occupancy"
    )

    # Wishlist & Destination Planner
    app.register_blueprint(wishlist.sites_bp, url_prefix="/api/sites")
    app.register_blueprint(signed_in(wishlist.bp), url_prefix="/api/wishlist")
    # Emails (booking codes, receipts) and the in-app inbox
    app.register_blueprint(signed_in(emails.bp), url_prefix="/api/emails")
    # Seasonal Rate Adjustment Engine
    from routes import seasonal_rates
    app.register_blueprint(
        signed_in(seasonal_rates.bp, "hotel_manager", "admin"),
        url_prefix="/api/seasonal-rates"
    )

    # Weather Advisory Widget
    from routes import weather
    app.register_blueprint(
        weather.bp,
        url_prefix="/api/weather"
    )

    # Accounts (admins only)
    app.register_blueprint(signed_in(users.bp, "admin"), url_prefix="/api/users")

    @app.get("/api")
    def status():
        return jsonify({"app": "GhurboDesh API", "status": "running"})

    # The website: the built React app in web/dist. Every page that is not an /api route gets index.html,
    # and React picks the page.
    @app.get("/")
    @app.get("/<path:path>")
    def website(path=""):
        if path == "api" or path.startswith("api/"):
            return not_found()
        if not (config.WEB_DIST / "index.html").exists():
            return jsonify({"app": "GhurboDesh API", "status": "running", "website": "not built (run npm run build in web/)"})
        if path and (config.WEB_DIST / path).is_file():
            return send_from_directory(config.WEB_DIST, path, max_age=3600)
        return send_from_directory(config.WEB_DIST, "index.html", max_age=0)

    # ---- errors: always {"success": false, "message": "..."} ----
    def not_found():
        url = request.full_path.rstrip("?") if request.query_string else request.path
        return jsonify({"success": False, "message": f"Route not found: {request.method} {url}"}), 404

    @app.errorhandler(ApiError)
    def api_error(err):
        return jsonify({"success": False, "message": err.message}), err.status

    @app.errorhandler(DuplicateKeyError)
    def duplicate(err):
        keys = ", ".join((err.details or {}).get("keyValue", {}).keys()) or "a unique field"
        return jsonify({"success": False, "message": f"Duplicate value for {keys}"}), 409

    @app.errorhandler(HTTPException)
    def http_error(err):
        if err.code in (404, 405):  # unknown address, or a method the address does not have
            return not_found()
        return jsonify({"success": False, "message": err.description}), err.code

    @app.errorhandler(Exception)
    def server_error(err):
        app.logger.exception(err)
        return jsonify({"success": False, "message": str(err) or "Server error"}), 500

    return app


app = create_app()

if __name__ == "__main__":
    from waitress import serve

    database.connect(config.MONGO_URI)
    database.ensure_indexes()
    print(f"GhurboDesh running on http://localhost:{config.PORT}", flush=True)
    serve(app, host="127.0.0.1", port=config.PORT, threads=8)
