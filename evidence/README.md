# Evidence index

These files contain actual local execution results, not fabricated telemetry. Timestamps in JSON are UTC. This index describes a local Kind demonstration on December 18, 2026, not public cloud hosting.

## Q1

- `registry-verification.json`: current readback of both pushed GHCR package versions and registry manifests; records exact digests and **public** visibility.
- `public-registry-verification.json`: both anonymous `docker pull` commands returned exit code 0 using an empty isolated Docker config, with no saved registry credentials. Images were already cached locally, and Docker verified each remote digest as up to date; this is not a claim of downloading uncached layers.
- `registry-initial-private.json`: historical package/manifests snapshot before the owner made both packages public. It is retained transparently and is not the final visibility state.
- `q1-verification.json`: catalogue HTTP 200 and demo order HTTP 201 through frontend nginx; an inserted catalogue book survived PostgreSQL Pod replacement, with different before/after Pod UIDs and the PVC retained. Captures Pods, Services and Bound PVCs.
- `final-state.json`: final six Ready Pods, three Bound PVCs, backend UID/GID 1000, current Services and disabled controlled-error endpoint (HTTP 404).
- `backend-metrics.txt`: actual backend `/metrics` output with HTTP counters and process metrics.
- `browser-order.json`: real browser button click issued a POST and received HTTP 201 / `Demo order accepted`.
- `screenshots/01-bookstore-catalogue.png`: browser-rendered supplied React catalogue.

## Q2

- `q2-verification.json`: Prometheus active targets, five nonempty live query results (including all three required queries), Grafana datasource, provisioned alert definition and evaluated state.
- `grafana-dashboard-export.json`: dashboard exported from the running Grafana API. Reproducible source provisioning is in `../grafana/dashboards/online-bookstore.json`.
- `alert-test.json`: timestamped Grafana state samples plus actual HTTP response counts during bounded normal, controlled-500 and recovery phases. Only a completed run with assertions passing is proof of the full transition; inspect its `complete`, `observed_states` and final sample.
- `screenshots/02-prometheus-targets.png`: live scrape-target UI.
- `screenshots/02-promql-{1,2,3}.png`: executed required PromQL queries and their real table output.
- `screenshots/02-promql-2-controlled-errors.png`: captured counter vector while the controlled 500 series existed, before restart reset the counters.
- `screenshots/03-grafana-dashboard.png`: four real-data panels.
- `screenshots/03-grafana-dashboard-during-test.png`: earlier dashboard capture during the controlled test; rolling updates may briefly show two ready Pods.
- `screenshots/04-grafana-alert-firing.png`: actual Grafana Firing state captured during controlled HTTP 500 traffic.
- `screenshots/05-grafana-alert-details.png`: actual rule detail page showing its name, Normal state, 15-second evaluation interval, two-minute condition description, traffic-gated PromQL and threshold B > 5.
- `screenshots/04-grafana-alert-rule.png`: latest rule-list capture. Alert definition, 2m pending period and 15s interval are also recorded in the authenticated API export.

## Checks and transparent failures

- `checks-initial-failure.json`: preserved earlier validation failure while the live alert toggle had replaced ConfigMap `valueFrom` with a literal `value`. The script now patches the ConfigMap instead; the live Deployment was restored, and the final server-side validation passed.
- `security-check.json`: scanned candidate publication files for actual generated credentials and credential patterns; excluded private runtime directories.
- The first browser capture timed out waiting for persistent UI network activity to become idle. The capture script now waits for DOM readiness and real catalogue elements; its subsequent real-browser run passed.
- `evidence-validation.json`: separate assertion-based validation of the actual historical alert samples, successful checks, persistence result and live query evidence. It records 19 application/evidence tests, seven successful check commands, 51 alert evaluation samples and 406 real HTTP 500 responses. The recorded live run predates the evidence-completion flag ordering fix; the new three-test regression suite checks that failed future runs cannot be marked complete.
- `checks.json`: test/build/manifest-validation/promtool commands, exit codes and raw output from the latest check run.
- `postgres-initialization-failure.log`: preserved failure from the first, unusable lab database initialization. The newly created Pod was replaced before initialization completed, leaving partial PGDATA. Only that task-created unusable PVC was reset; the final successful persistence evidence is from the subsequently initialized volume. TCP startup and authenticated SQL readiness probes now prevent a temporary Unix-socket-only initialization server from being treated as fully ready.
- During initial Kubernetes startup, named image user `node` could not satisfy kubelet's numeric non-root verification. The backend manifest now explicitly sets verified UID/GID 1000.
- Docker Hub returned HTTP 429 from Kind. Matching locally pulled/built images were imported into the node using `docker save --platform=linux/amd64` and containerd import. An authenticated GHCR pull Secret was configured separately.
- PostgreSQL replacement can cause the starter backend's idle connection to terminate; Kubernetes restarts it, and the verifier waits for backend availability before checking persisted data. Backend counter resets during those restarts are expected and handled by PromQL `rate`.

No passwords, Docker credentials, tokens, kubeconfigs, `.local/` data or private browser state belong in this directory.
