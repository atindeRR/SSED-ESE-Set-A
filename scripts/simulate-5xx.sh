#!/usr/bin/env bash
# Controlled test for the Grafana alert "Bookstore backend HTTP 5xx error rate above 5%".
#
#   start : scale PostgreSQL to 0 and send steady traffic to /api/books in the background.
#           The backend stays up but every /api/books request returns HTTP 500.
#           The alert goes Normal -> Pending (immediately) -> Firing (after 2 minutes).
#   stop  : stop the traffic and scale PostgreSQL back to 1 (data is kept on the PVC).
#   status: show the alert rule state from Grafana.
#
# Usage: scripts/simulate-5xx.sh start|stop|status
set -uo pipefail
APP=${APP_URL:-http://localhost:30080}
GRAFANA=${GRAFANA_URL:-http://localhost:30300}
PIDFILE=/tmp/bookstore-5xx-traffic.pid

status() {
  curl -s -u admin:admin "$GRAFANA/api/prometheus/grafana/api/v1/rules" |
    jq -r '.data.groups[].rules[] | "\(.name): \(.state)  (health: \(.health))"'
}

case "${1:-}" in
  start)
    kubectl -n bookstore scale deploy/postgres --replicas=0
    kubectl -n bookstore wait --for=delete pod -l app=postgres --timeout=60s || true
    ( while true; do
        curl -s -o /dev/null -w '%{http_code}\n' "$APP/api/books"
        sleep 1
      done >/tmp/bookstore-5xx-traffic.log 2>&1 ) &
    echo $! > "$PIDFILE"
    echo "PostgreSQL scaled to 0; traffic generator running (pid $(cat $PIDFILE))."
    echo "Watch: Grafana > Alerting > Alert rules, or run: $0 status"
    ;;
  stop)
    [ -f "$PIDFILE" ] && kill "$(cat $PIDFILE)" 2>/dev/null && rm -f "$PIDFILE"
    kubectl -n bookstore scale deploy/postgres --replicas=1
    kubectl -n bookstore rollout status deploy/postgres --timeout=120s
    echo "Recovered. The alert returns to Normal once the 5m error rate drops below 5%."
    ;;
  status) status ;;
  *) echo "usage: $0 start|stop|status"; exit 1 ;;
esac
