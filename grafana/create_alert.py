import json
import base64
import getpass
import urllib.request
from pathlib import Path

BASE = "http://localhost:3001"
password = getpass.getpass("Grafana admin password: ")
auth = base64.b64encode(f"admin:{password}".encode()).decode()

def api(path, payload=None, method=None):
    request = urllib.request.Request(
        BASE + path,
        data=json.dumps(payload).encode() if payload is not None else None,
        method=method,
        headers={
            "Authorization": "Basic " + auth,
            "Content-Type": "application/json",
            "X-Disable-Provenance": "true"
        }
    )
    with urllib.request.urlopen(request) as response:
        return json.load(response)

sources = api("/api/datasources")
uid = next(s["uid"] for s in sources if s["type"] == "prometheus")

folders = api("/api/folders")
folder = next((f for f in folders if f["title"] == "Bookstore Alerts"), None)

if not folder:
    folder = api("/api/folders", {
        "title": "Bookstore Alerts",
        "uid": "bookstore-alerts"
    })

expr = '''
100 *
(sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
/
clamp_min(sum(rate(http_requests_total[5m])), 0.001)
*
(sum(rate(http_requests_total[5m])) >= bool 0.1)
'''.strip()

rule = {
    "uid": "bookstore-high-5xx",
    "title": "High HTTP 5xx Error Rate",
    "ruleGroup": "Bookstore Monitoring",
    "folderUID": folder["uid"],
    "orgID": 1,
    "condition": "B",
    "for": "2m",
    "noDataState": "NoData",
    "execErrState": "Error",
    "isPaused": False,
    "annotations": {
        "summary": "Bookstore HTTP 5xx error rate exceeds 5%"
    },
    "labels": {
        "severity": "critical",
        "application": "bookstore"
    },
    "data": [
        {
            "refId": "A",
            "queryType": "",
            "relativeTimeRange": {"from": 300, "to": 0},
            "datasourceUid": uid,
            "model": {
                "refId": "A",
                "expr": expr,
                "instant": True,
                "range": False,
                "datasource": {
                    "type": "prometheus",
                    "uid": uid
                }
            }
        },
        {
            "refId": "B",
            "queryType": "",
            "relativeTimeRange": {"from": 0, "to": 0},
            "datasourceUid": "__expr__",
            "model": {
                "refId": "B",
                "type": "threshold",
                "expression": "A",
                "datasource": {
                    "type": "__expr__",
                    "uid": "__expr__"
                },
                "conditions": [{
                    "type": "query",
                    "evaluator": {
                        "type": "gt",
                        "params": [5]
                    },
                    "operator": {"type": "and"},
                    "query": {"params": ["B"]},
                    "reducer": {
                        "type": "last",
                        "params": []
                    }
                }]
            }
        }
    ]
}

rules = api("/api/v1/provisioning/alert-rules")

if any(r["uid"] == rule["uid"] for r in rules):
    api("/api/v1/provisioning/alert-rules/" + rule["uid"], rule, "PUT")
else:
    api("/api/v1/provisioning/alert-rules", rule, "POST")

group_path = (
    "/api/v1/provisioning/folder/" + folder["uid"]
    + "/rule-groups/Bookstore%20Monitoring"
)

group = api(group_path)
group["interval"] = 30
api(group_path, group, "PUT")

export = api(
    "/api/v1/provisioning/alert-rules/bookstore-high-5xx/export"
    "?format=json"
)

Path("grafana/alert-rule.json").write_text(
    json.dumps(export, indent=2)
)

print("Alert successfully created.")
print("Threshold: 5%")
print("Pending period: 2 minutes")
print("Evaluation interval: 30 seconds")
print("Exported: grafana/alert-rule.json")
