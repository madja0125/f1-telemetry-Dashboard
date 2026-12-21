

import fastf1
from functools import lru_cache


@lru_cache(maxsize=4)
def load_session(year, grand_prix):
    session = fastf1.get_session(
        year,
        grand_prix,
        "R"
    )

    session.load(
        laps=True,
        telemetry=False,
        weather=False,
        messages=False
    )

    return session


def get_fastest_laps(year, grand_prix):

    session = load_session(year, grand_prix)

    fastest_laps = (
        session.laps
        .groupby("Driver")["LapTime"]
        .min()
        .dropna()
        .sort_values()
    )

    results = []

    for driver, lap_time in fastest_laps.items():

        results.append({
            "driver": driver,
            "lap_time": lap_time.total_seconds()
        })

    return results


@lru_cache(maxsize=4)
def load_telemetry_session(year, grand_prix):

    session = fastf1.get_session(
        year,
        grand_prix,
        "R"
    )

    session.load(
        laps=True,
        telemetry=True,
        weather=False,
        messages=False
    )

    return session


def get_driver_telemetry(year, grand_prix, driver):

    session = load_telemetry_session(
        year,
        grand_prix
    )

    lap = session.laps.pick_drivers(
        driver
    ).pick_fastest()

    position = lap.get_pos_data()
    print(position.head())
    print(position.columns)
    print("Position samples:,", len(position))

    if lap is None:
        raise ValueError("Driver lap not found")

    telemetry = lap.get_telemetry()

    columns = [
        "Distance",
        "Speed",
        "Throttle",
        "Brake",
        "nGear",
        "Time",
        "X",
        "Y"
     ]

    telemetry = telemetry[columns].dropna()

    if telemetry.empty:
        raise ValueError("No telemetry available")

    return {
        "driver": driver,
        "lap_time": lap["LapTime"].total_seconds(),
        "distance": telemetry["Distance"].tolist(),
        "speed": telemetry["Speed"].tolist(),
        "throttle": telemetry["Throttle"].tolist(),
        "brake": telemetry["Brake"].astype(int).tolist(),
        "gear": telemetry["nGear"].tolist(),
        "time": telemetry["Time"].dt.total_seconds().tolist(),
        "x": telemetry["X"].tolist(),
        "y": telemetry["Y"].tolist()
    }

