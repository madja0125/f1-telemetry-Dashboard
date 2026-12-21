
from flask import Flask
from pathlib import Path
import fastf1


def create_app():
    app = Flask(__name__)

    # Create the FastF1 cache directory.
    base_dir = Path(__file__).resolve().parent.parent
    cache_dir = base_dir / "data" / "cache"
    cache_dir.mkdir(parents=True, exist_ok=True)

    # Enable local caching of F1 data.
    fastf1.Cache.enable_cache(str(cache_dir))

    from app.routes import main

    app.register_blueprint(main)

    return app

