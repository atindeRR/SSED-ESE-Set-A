import json
import base64
import getpass
import urllib.request
from pathlib import Path

BASE = "http://localhost:3001"
password = getpass.getpass("Enter Grafana admin password: ")

auth = base64.b64encode(
    f"admin:{password}".encode()
).decode()

def api(path, payload=None):
    request = urllib.request.Request(
        BASE + path,
        data=json.dumps(payload).encode() if payload is not None else None,
        headers={
            "Authorization": "Basic " + auth,
            "Content-Type": "application/json"
        }
    )
    with urllib.request.urlopen(request) as response:
        return json.load(response)

sources = api("/api/datasources")
source = next(s for s in sources if s["type"] == "prometheus")
ds = {"type": "prometheus", "uid": source["uid"]}

def panel(pid, title, kind, query, x, y, unit, legend, instant=False):
    return {
        "id": pid,
        "title": title,
        "type": kind,
        "datasource": ds,
        "gridPos": {"x": x, "y": y, "w": 12, "h": 9},
        "targets": [{
            "refId": "A",
            "datasource": ds,
            "expr": query,
            "editorMode": "code",
            "legendFormat": legend,
            "instant": instant,
            "range": not instant
        }],
        "fieldConfig": {
            "defaults": {"unit": unit},
            "overrides": []
        },
        "options": {}
    }

p1 = panel(
    1, "HTTP Request Rate", "timeseries",
    'sum(rate(http_requests_total[5m]))',
    0, 0, "reqps", "Requests/sec"
)

p2 = panel(
    2, "HTTP Requests by Status Code", "bargauge",
    'sum by (status_code) (http_requests_total)',
    12, 0, "short", "{{status_code}}", True
)
p2["options"] = {
    "orientation": "horizontal",
    "displayMode": "gradient",
    "reduceOptions": {
        "calcs": ["lastNotNull"],
        "values": False
    }
}

p3 = panel(
    3, "Backend CPU Usage", "timeseries",
    '100 * sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container="backend"}[5m]))',
    0, 9, "percent", "Backend CPU"
)

p4 = panel(
    4, "Backend Availability", "stat",
    'up{job="bookstore-backend"}',
    12, 9, "none", "Backend", True
)

p4["fieldConfig"]["defaults"].update({
    "min": 0,
    "max": 1,
    "mappings": [{
        "type": "value",
        "options": {
            "0": {"text": "DOWN", "color": "red"},
            "1": {"text": "UP", "color": "green"}
        }
    }],
    "thresholds": {
        "mode": "absolute",
        "steps": [
            {"color": "red", "value": None},
            {"color": "green", "value": 1}
        ]
    }
})

p4["options"] = {
    "colorMode": "value",
    "graphMode": "none",
    "textMode": "value",
    "justifyMode": "center",
    "reduceOptions": {
        "calcs": ["lastNotNull"],
        "values": False
    }
}

dashboard = {
    "id": None,
    "uid": "online-bookstore-monitoring",
    "title": "Online Bookstore Monitoring",
    "tags": ["bookstore", "kubernetes", "prometheus"],
    "timezone": "browser",
    "schemaVersion": 39,
    "version": 0,
    "refresh": "10s",
    "time": {"from": "now-15m", "to": "now"},
    "panels": [p1, p2, p3, p4]
}

result = api("/api/dashboards/db", {
    "dashboard": dashboard,
    "overwrite": True,
    "message": "Configure bookstore monitoring panels"
})

exported = api(
    "/api/dashboards/uid/" + dashboard["uid"]
)["dashboard"]

exported["id"] = None

Path("grafana/dashboard.json").write_text(
    json.dumps(exported, indent=2)
)

print("\nDashboard successfully created.")
print("JSON exported: grafana/dashboard.json")
print("Dashboard URL:", BASE + result["url"])
