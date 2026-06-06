"""Navigation utilities: geocoding, detailed directions, hazard checks."""

import math
import re
from typing import Any, Dict, List, Optional, Tuple

NOMINATIM_HEADERS = {"User-Agent": "AIM-AI-Disaster-Relief/55.0 (emergency navigation)"}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlon / 2) ** 2
    return r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def point_to_segment_km(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    """Approximate distance from point (lat,lon) to segment in km."""
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return haversine_km(px, py, ax, ay)
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    proj_lat = ax + t * dx
    proj_lon = ay + t * dy
    return haversine_km(px, py, proj_lat, proj_lon)


def min_distance_to_polyline_km(lat: float, lon: float, coords: List[List[float]]) -> float:
    if not coords or len(coords) < 2:
        return float("inf")
    best = float("inf")
    for i in range(len(coords) - 1):
        lon1, lat1 = coords[i][0], coords[i][1]
        lon2, lat2 = coords[i + 1][0], coords[i + 1][1]
        d = point_to_segment_km(lat, lon, lat1, lon1, lat2, lon2)
        best = min(best, d)
    return best


def format_distance(meters: float) -> str:
    if meters >= 1000:
        return f"{meters / 1000:.1f} km"
    return f"{int(round(meters))} m"


def format_duration(seconds: float) -> str:
    if seconds >= 3600:
        h = int(seconds // 3600)
        m = int((seconds % 3600) // 60)
        return f"{h} hr {m} min"
    if seconds >= 60:
        return f"{int(round(seconds / 60))} min"
    return f"{int(round(seconds))} sec"


def build_step_instruction(step: dict, step_index: int) -> str:
    """Human-readable turn-by-turn instruction from OSRM step."""
    maneuver = step.get("maneuver") or {}
    mtype = maneuver.get("type", "")
    modifier = (maneuver.get("modifier") or "").replace("_", " ").strip()
    road = (step.get("name") or "").strip()
    ref = (step.get("ref") or "").strip()
    road_label = road or ref or "the road"
    destinations = step.get("destinations") or maneuver.get("exit") or ""

    if mtype == "depart":
        return f"Step {step_index}: Head {modifier or 'out'} on {road_label}" if modifier else f"Step {step_index}: Depart on {road_label}"
    if mtype == "arrive":
        side = modifier or "at your destination"
        return f"Step {step_index}: Arrive {side}"
    if mtype == "roundabout" or mtype == "rotary":
        exit_n = destinations or modifier or "the"
        return f"Step {step_index}: At the roundabout, take exit {exit_n} onto {road_label}"
    if mtype == "roundabout turn":
        return f"Step {step_index}: At the roundabout, turn {modifier} onto {road_label}"
    if mtype == "fork":
        return f"Step {step_index}: At the fork, keep {modifier} onto {road_label}"
    if mtype == "merge":
        return f"Step {step_index}: Merge {modifier} onto {road_label}".strip()
    if mtype == "end of road":
        return f"Step {step_index}: At road end, turn {modifier} onto {road_label}"
    if mtype == "continue":
        return f"Step {step_index}: Continue on {road_label}"
    if mtype == "new name":
        return f"Step {step_index}: Continue onto {road_label}"
    if mtype == "turn":
        return f"Step {step_index}: Turn {modifier} onto {road_label}"
    if mtype in ("ramp", "on ramp", "off ramp"):
        return f"Step {step_index}: Take the ramp {modifier} onto {road_label}".strip()
    if mtype == "notification":
        return f"Step {step_index}: {modifier or 'Continue'} on {road_label}".strip()
    return f"Step {step_index}: Continue on {road_label}"


def normalize_dial_number(number: str) -> str:
    """Strip formatting for tel: links while keeping leading +."""
    if not number:
        return ""
    cleaned = re.sub(r"[^\d+]", "", str(number))
    return cleaned


def nominatim_reverse(requests_mod, lat: float, lon: float) -> Dict[str, Any]:
    resp = requests_mod.get(
        "https://nominatim.openstreetmap.org/reverse",
        params={"lat": lat, "lon": lon, "format": "json", "addressdetails": 1, "zoom": 14},
        headers=NOMINATIM_HEADERS,
        timeout=10,
    )
    if resp.status_code != 200:
        return {}
    data = resp.json()
    addr = data.get("address") or {}
    return {
        "lat": lat,
        "lon": lon,
        "display_name": data.get("display_name", ""),
        "city": addr.get("city") or addr.get("town") or addr.get("village") or addr.get("suburb") or "",
        "region": addr.get("state") or addr.get("region") or "",
        "country": addr.get("country", ""),
        "country_code": (addr.get("country_code") or "").upper(),
        "postal_code": addr.get("postcode", ""),
    }


def nominatim_search(requests_mod, query: str, limit: int = 1) -> List[Dict[str, Any]]:
    resp = requests_mod.get(
        "https://nominatim.openstreetmap.org/search",
        params={"q": query, "format": "json", "addressdetails": 1, "limit": limit},
        headers=NOMINATIM_HEADERS,
        timeout=12,
    )
    if resp.status_code != 200:
        return []
    results = []
    for item in resp.json():
        addr = item.get("address") or {}
        results.append({
            "lat": float(item["lat"]),
            "lon": float(item["lon"]),
            "display_name": item.get("display_name", query),
            "city": addr.get("city") or addr.get("town") or addr.get("village") or "",
            "country": addr.get("country", ""),
            "country_code": (addr.get("country_code") or "").upper(),
        })
    return results


def hazards_along_route(
    coords: List[List[float]],
    zones: List[dict],
    zone_key: str = "type",
    threshold_km: float = 15.0,
) -> List[dict]:
    """Find hazard zones within threshold_km of any route segment."""
    if not coords:
        return []
    hits = []
    seen = set()
    for z in zones:
        zid = z.get("id", z.get("name"))
        if zid in seen:
            continue
        dist = min_distance_to_polyline_km(z["lat"], z["lon"], coords)
        radius = z.get("radius", 10)
        if dist <= max(threshold_km, radius * 1.5):
            seen.add(zid)
            hits.append({
                "id": zid,
                "name": z.get("name", "Zone"),
                "type": z.get(zone_key, z.get("type", "")),
                "severity": z.get("severity", "medium"),
                "country": z.get("country", ""),
                "desc": z.get("desc", ""),
                "distance_from_route_km": round(dist, 1),
            })
    return sorted(hits, key=lambda x: x["distance_from_route_km"])
