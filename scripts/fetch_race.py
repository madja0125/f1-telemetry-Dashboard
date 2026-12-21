
import fastf1
from pathlib import Path

# Project directory
BASE_DIR = Path(__file__).resolve().parent.parent

# Enable FastF1 cache
CACHE_DIR = BASE_DIR / "data" / "cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

fastf1.Cache.enable_cache(str(CACHE_DIR))


def fetch_belgium_race():

    print("Loading 2025 Belgium Grand Prix...")

    # Retrieve the race session
    session = fastf1.get_session(
        2025,
        "Belgium Grand Prix",
        "R"
    )

    # Load historical race data
    session.load(
        laps=True,
        telemetry=False,
        weather=False,
        messages=False
    )

    # Retrieve lap information
    laps = session.laps

    print("\nRace information")
    print("----------------")
    print(session.event["EventName"])
    print("Season:", session.event.year)

    print("\nFastest lap per driver")
    print("----------------------")

    fastest_laps = (
        laps.groupby("Driver")["LapTime"]
        .min()
        .sort_values()
    )

    print(fastest_laps)

    print("\nTotal laps:", len(laps))
    print("Drivers:", laps["Driver"].nunique())

    print("\nData retrieval successful!")


if __name__ == "__main__":
    fetch_belgium_race()

