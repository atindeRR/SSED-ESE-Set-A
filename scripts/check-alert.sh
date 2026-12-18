#!/usr/bin/env bash
set -euo pipefail
echo "=== 5xx % ==="
curl -sG --data-urlencode 'query=(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100' http://127.0.0.1:9090/api/v1/query
echo ""
echo "=== Total RPS ==="
curl -sG --data-urlencode 'query=sum(rate(http_requests_total[5m]))' http://127.0.0.1:9090/api/v1/query
echo ""
echo "=== Grafana Alert Eval ==="
curl -s -u admin:admin "http://127.0.0.1:3001/api/prometheus/grafana/api/v1/rules" | jq '.data.groups[].rules[]'
