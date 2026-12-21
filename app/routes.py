
from app.services.telemetry import get_fastest_laps
from flask import Blueprint, jsonify, render_template
from flask import current_app
from app.services.telemetry import get_driver_telemetry
main = Blueprint("main", __name__)


@main.route("/")
def index():
    return render_template("index.html")


@main.route("/api/health")
def health():
    return jsonify({
        "status": "success",
        "message": "F1 Telemetry Dashboard is running!"
    })



@main.route("/api/fastest-laps")
def fastest_laps():

    try:
        results = get_fastest_laps(
            2025,
            "Belgium"
        )

        return jsonify(results)

    except Exception:
        current_app.logger.exception(
            "Failed to load race data"
        )

        return jsonify({
            "error": "Unable to load race data"
        }), 502


@main.route("/api/telemetry/<driver>")
def telemetry(driver):

    try:

        data = get_driver_telemetry(
            2025,
            "Belgium",
            driver.upper()
        )

        return jsonify(data)

    except ValueError as error:

        return jsonify({
            "error": str(error)
        }), 404

    except Exception:

        current_app.logger.exception(
            "Telemetry retrieval failed"
        )

        return jsonify({
            "error": "Unable to retrieve telemetry"
        }), 502

