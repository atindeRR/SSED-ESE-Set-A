"""Run with Python 3 while both local forwards are active."""
import datetime
import json
import sys
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

app = "http://127.0.0.1:18081"
prom = "http://127.0.0.1:19090/api/v1/"
queries = [
    'sum(rate(http_requests_total[5m]))',
    'sum by (status_code) (http_requests_total)',
    'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))',
]

def api(path):
    with urlopen(prom + path, timeout=10) as response:
        result = json.load(response)
        assert result["status"] == "success"
        return result["data"]

def query(expression):
    rows = api("query?" + urlencode({"query": expression}))["result"]
    assert rows, expression
    print(expression)
    for row in rows:
        print(" ", row["metric"], row["value"][1])
    return rows

def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()

print("Bookstore Q2 Part A", now())
if "--traffic" in sys.argv:
    for i in range(4):
        with urlopen(app + "/api/books", timeout=10) as response:
            books = json.load(response)
            print("GET /api/books", response.status, len(books), "books")
        time.sleep(1)
    request = Request(app + "/api/orders",
                      json.dumps({"bookIds": [books[0]["id"]]}).encode(),
                      {"Content-Type": "application/json"})
    with urlopen(request, timeout=10) as response:
        print("POST /api/orders", response.status, json.load(response))
        assert response.status == 201
    time.sleep(12)

with urlopen(app + "/metrics", timeout=10) as response:
    print(app + "/metrics", response.status)
    for line in response.read().decode().splitlines():
        if line.startswith(("http_requests_total{", "process_cpu_seconds_total ", "process_resident_memory_bytes ")):
            print(line)

targets = api("targets?state=active")["activeTargets"]
for target in targets:
    print(target["scrapeUrl"], target["health"].upper(), target["lastScrape"])
assert {"bookstore-backend", "kubelet-cadvisor"} <= {t["labels"]["job"] for t in targets if t["health"] == "up"}
print("Successful scrapes in the last five minutes")
query("sum_over_time(up[5m])")
print("PromQL instant results", now())
for i, expression in enumerate(queries, 1):
    if len(sys.argv) == 1 or sys.argv[1] in (str(i), "--traffic"):
        query(expression)
if len(sys.argv) == 1 or "--traffic" in sys.argv:
    print("CPU breakdown in cores")
    rows = query(queries[2].replace("sum(", "sum by (container) ("))
    assert {"backend", "frontend", "postgres"} <= {row["metric"]["container"] for row in rows}
    print("HTTP rate includes health probes and metrics scrapes. Counts are cumulative.")
    print("CPU is measured in cores. Rates use available samples within the last five minutes.")
