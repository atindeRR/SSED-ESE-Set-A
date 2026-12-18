#!/usr/bin/env python3
"""Builds docs/SSED-ESE-SetA-Evidence.html in the format of the
"SSED ESE - Set A Screenshot Checklist & Evidence Format", using the images in screenshots/.
Print to PDF with headless Chrome:
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer \
     --print-to-pdf=docs/SSED-ESE-SetA-Evidence.pdf docs/SSED-ESE-SetA-Evidence.html
"""
import html, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
E = lambda s: html.escape(s)
pr_file = ROOT / "evidence" / "pr-url.txt"
INFO = [
    ("Student Name", "Rishabh Singh"),
    ("University Roll Number", "202401100300201"),
    ("GitHub Username", "Rishabhsingh26"),
    ("Forked Repository URL", "https://github.com/Rishabhsingh26/SSED-ESE-Set-A"),
    ("Pull Request URL", pr_file.read_text().strip() if pr_file.exists() else "—"),
    ("Application URL", "http://localhost:8080 (kubectl -n bookstore port-forward svc/frontend 8080:80) · NodePort :30080 · Ingress http://bookstore.local"),
    ("Docker Hub images", "https://hub.docker.com/r/rishabh26104/bookstore-backend · https://hub.docker.com/r/rishabh26104/bookstore-frontend"),
    ("Cluster", "Docker Desktop Kubernetes v1.36.1 (kind, 1 node)"),
]

# (no, title, what it should show, [screenshot paths], optional note html)
SECTIONS = [
 ("Q1 – Part A: Docker Containerization (10 Marks)", [
  (1, "Frontend Dockerfile", "Show the multi-stage build configuration.", ["Q1-Docker/01-frontend-dockerfile"],
   "Stage 1 <code>node:22-alpine</code> builds the Vite bundle (on the build machine's platform); stage 2 <code>nginx:1.27-alpine</code> serves only the static output with <code>nginx.conf</code>, which proxies <code>/api/</code> to the backend Service."),
  (2, "Backend Dockerfile", "Show backend image configuration and environment-based database connection.", ["Q1-Docker/02-backend-dockerfile"],
   "Production dependencies only, non-root <code>node</code> user, health check. The database connection string is read from <code>DATABASE_URL</code>, which Kubernetes builds from the ConfigMap and Secret."),
  (3, "Docker images", "Run `docker images`; show both bookstore images and tags.", ["Q1-Docker/03-docker-images"], ""),
  (4, "Docker Hub images", "Show both images successfully pushed to your Docker Hub account.",
   ["Q1-Docker/04-dockerhub-push", "Q1-Docker/04-dockerhub-backend", "Q1-Docker/04-dockerhub-frontend"],
   "Pushed images (linux/arm64): <code>docker.io/rishabh26104/bookstore-backend:1.0.0</code> and <code>docker.io/rishabh26104/bookstore-frontend:1.0.0</code>."),
 ]),
 ("Q1 – Part B: Kubernetes Deployment (30 Marks)", [
  (5, "Namespace", "`kubectl get namespaces` — show bookstore namespace.", ["Q1-Kubernetes/05-namespace"], ""),
  (6, "Pods", "`kubectl get pods -n bookstore` — frontend, backend and database Pods Ready/Running.", ["Q1-Kubernetes/06-pods"],
   "The second command shows the images (pulled from Docker Hub), and the backend's <code>DATABASE_URL</code> pointing at the PostgreSQL Service DNS name <code>postgres.bookstore.svc.cluster.local</code> (password masked)."),
  (7, "Services", "`kubectl get svc -n bookstore` — backend/PostgreSQL ClusterIP and frontend exposure.", ["Q1-Kubernetes/07-services"], ""),
  (8, "PVC", "`kubectl get pvc -n bookstore` — database claim Bound, where supported.", ["Q1-Kubernetes/08-pvc"], ""),
  (9, "ConfigMap", "`kubectl get configmap -n bookstore` — non-sensitive configuration.", ["Q1-Kubernetes/09-configmap"], ""),
  (10, "Secret (safe evidence)", "`kubectl get secrets -n bookstore` — show names/type only; do not reveal values.", ["Q1-Kubernetes/10-secret"], ""),
  (11, "Deployments", "`kubectl get deployments -n bookstore` — show desired and ready replicas.", ["Q1-Kubernetes/11-deployments"],
   "The second command shows the backend's CPU/memory requests and limits and the liveness/readiness probes on <code>/health</code>."),
  (12, "Application running", "Browser screenshot showing the deployed bookstore page and URL.", ["Q1-Kubernetes/12-application-running", "Q1-Kubernetes/12-application-url"],
   "Page served at <b>http://localhost:8080</b> through <code>kubectl -n bookstore port-forward svc/frontend 8080:80</code> (the terminal capture shows the port-forward and the HTTP 200 from that URL)."),
  (13, "Book catalogue", "Show books successfully loaded from the backend.", ["Q1-Kubernetes/13-book-catalogue", "Q1-Kubernetes/13-api-books"], ""),
  (14, "Demo order", "Show a successful demo order submission/response.", ["Q1-Kubernetes/14-demo-order", "Q1-Kubernetes/14-api-order"],
   "Clicking <i>Place demo order</i> returns <code>Demo order accepted</code> with an order id (the app shows it with <code>alert()</code>; the headless capture displays that message as a banner). The same request with curl returns HTTP 201."),
 ]),
 ("Q2 – Part A: Prometheus & PromQL (20 Marks)", [
  (15, "Backend metrics endpoint", "Open `/metrics` and show Prometheus-format metrics.", ["Q2-Prometheus/15-metrics-curl", "Q2-Prometheus/15-backend-metrics"],
   "The backend uses <code>prom-client</code>: default process/Node.js metrics plus the counter <code>http_requests_total{method, route, status_code}</code>."),
  (16, "Prometheus target", "Status → Targets; backend scrape target should be UP.", ["Q2-Prometheus/16-prometheus-targets"],
   "Prometheus discovers the endpoints of Service <code>backend</code> in namespace <code>bookstore</code> (kubernetes_sd_configs, role endpoints). cAdvisor and kube-state-metrics are scraped too."),
  (17, "HTTP request rate", "`sum(rate(http_requests_total[5m]))` — show query and result.", ["Q2-Prometheus/17-http-request-rate", "Q2-Prometheus/17-http-request-rate-graph"],
   "<b>Explanation:</b> <code>rate(...[5m])</code> converts each cumulative counter into a per-second rate averaged over 5 minutes (handling counter resets on Pod restarts); <code>sum</code> adds all routes, status codes and backend Pods → total requests per second served by the backend."),
  (18, "Requests by status", "`sum by (status_code) (http_requests_total)` — show query and result.", ["Q2-Prometheus/18-requests-by-status"],
   "<b>Explanation:</b> adds the raw counters (total requests since each Pod started) keeping only the <code>status_code</code> label → one total per HTTP status. The 500s come from the controlled error test used for the alert."),
  (19, "Container CPU usage", "Show the bookstore namespace CPU query and its result.", ["Q2-Prometheus/19-container-cpu", "Q2-Prometheus/19-container-cpu-graph"],
   "<b>Explanation:</b> <code>container_cpu_usage_seconds_total</code> (cAdvisor) counts CPU seconds per container; its rate is CPU cores in use. <code>container!=\"\"</code> drops the Pod-level aggregate and <code>container!=\"POD\"</code> drops the pause container, so only application containers in <code>bookstore</code> are summed."),
 ]),
 ("Q2 – Part B: Grafana Dashboard (15 Marks)", [
  (20, "HTTP request rate panel", "Show time-series panel, title and query.", ["Q2-Grafana/20-request-rate-panel"], ""),
  (21, "HTTP requests by status", "Show status-code grouping panel.", ["Q2-Grafana/21-requests-by-status-panel"], ""),
  (22, "Backend CPU usage", "Show backend CPU usage panel.", ["Q2-Grafana/22-backend-cpu-panel"], ""),
  (23, "Pod availability/readiness", "Show Pod readiness if kube-state-metrics is available.", ["Q2-Grafana/23-pod-readiness-panel"],
   "kube-state-metrics is deployed; the panel shows ready backend Pods, available and desired replicas, and the scrape status of each backend Pod."),
  (24, "Full dashboard", "Show Online Bookstore Monitoring dashboard with collected data.", ["Q2-Grafana/24-full-dashboard", "Q2-Grafana/24-datasource"],
   "Grafana is connected to Prometheus through a provisioned data source (<code>http://prometheus.monitoring.svc.cluster.local:9090</code>)."),
 ]),
 ("Q2 – Part C: Alerting (10 Marks)", [
  (25, "Alert rule configuration", "Show rule name, query/condition and evaluation settings.", ["Q2-Alerting/25-alert-rule-configuration"], ""),
  (26, "5xx error-rate condition", "Show threshold: above 5% for 2 consecutive minutes.", ["Q2-Alerting/26-alert-condition"],
   "Condition <code>C: $A &gt; 5 &amp;&amp; $B &gt; 0.1</code>, evaluated every 1 minute with a <b>pending period of 2m</b> (Details tab), i.e. above 5% for 2 consecutive minutes. A = 5xx error rate (%), B = total request rate (req/s)."),
  (27, "Alert evaluation status", "Show current rule state and evaluation status.", ["Q2-Alerting/27-alert-evaluation-status", "Q2-Alerting/27-alert-instances"], ""),
  (28, "Controlled alert demonstration", "Show controlled test/simulated metric firing; include minimum-traffic safeguard.",
   ["Q2-Alerting/28-controlled-test", "Q2-Alerting/28-alert-history", "Q2-Alerting/28-error-rate-panel"],
   "Test endpoint <code>GET /api/simulate-error</code> returns HTTP 500 (enabled by <code>ENABLE_ERROR_SIMULATION=true</code> in the ConfigMap). "
   "The history shows Normal → Pending (05:35:40 UTC) → Alerting (05:37:40 UTC), exactly 2 minutes later, with A (error %) and B (req/s) at each evaluation. <b>Minimum-traffic safeguard:</b> the rule only fires when traffic B &gt; 0.1 req/s (~6 requests/min); <code>clamp_min(..., 0.001)</code> avoids division by zero; No data → OK, so an idle backend never alerts."),
 ]),
 ("Q2 – Part D: Documentation & Submission (5 Marks)", [
  (29, "README.md", "Show setup instructions, application URL, monitoring and verification steps.", ["Submission/29-readme"], ""),
  (30, "Forked GitHub repository", "Show source code, Dockerfiles, Kubernetes manifests and monitoring files.", ["Submission/30-forked-repository"], ""),
  (31, "Pull Request", "Show PR from your fork to the instructor's original repository.", ["Submission/31-pull-request"], ""),
  (32, "Grafana dashboard JSON", "Show exported dashboard JSON file in the project.", ["Submission/32-grafana-dashboard-json"], ""),
  (33, "Prometheus configuration", "Show Prometheus scrape configuration file.", ["Submission/33-prometheus-config"], ""),
 ]),
]

def info_table():
    rows = "".join(f'<tr><th>{E(k)}</th><td>{E(v)}</td></tr>' for k, v in INFO)
    return f'<table class="info">{rows}</table>'

def checklist(items):
    rows = "".join(f"<tr><td>{n}</td><td>{E(t)}</td><td>{E(w)}</td><td class='done'>✔</td></tr>" for n, t, w, *_ in items)
    return f'<table class="check"><thead><tr><th>No.</th><th>Screenshot / Evidence</th><th>What it should show / Command</th><th>Done</th></tr></thead><tbody>{rows}</tbody></table>'

def item_block(n, t, w, shots, note):
    imgs = []
    for s in shots:
        p = ROOT / "screenshots" / f"{s}.png"
        imgs.append(f'<img src="../screenshots/{s}.png"><div class="path">screenshots/{E(s)}.png</div>' if p.exists()
                    else f'<div class="missing">Missing: screenshots/{E(s)}.png</div>')
    return f'''<div class="item"><h3><span class="no">{n}</span>{E(t)} <span class="tick">✔ Done</span></h3>
<p class="what">{E(w)}</p>{f'<p class="note">{note}</p>' if note else ''}{''.join(imgs)}</div>'''

body = [f'''<section class="cover">
<h1>SSED ESE – SET A</h1><h1 class="h1b">ONLINE BOOKSTORE PROJECT<br>SCREENSHOT CHECKLIST &amp; EVIDENCE</h1>
<p class="sub">AI316B | Q1: Docker &amp; Kubernetes (50 Marks) | Q2: Prometheus &amp; Grafana (50 Marks)</p>
{info_table()}
<p class="instr"><b>Notes:</b> Every screenshot below was captured from the running deployment after the task worked.
Terminal screenshots show the exact command and its real output. Secret values and passwords are not shown.
All files are in the forked repository; screenshots are stored under <code>screenshots/</code> using the suggested folder structure.</p>
<h2>Summary</h2>{''.join(f'<div class="keep"><h4>{E(s)}</h4>' + checklist(items) + '</div>' for s, items in SECTIONS)}
</section>''']
for s, items in SECTIONS:
    body.append(f'<section><h2>{E(s)}</h2>{"".join(item_block(*i) for i in items)}</section>')

CSS = """
@page { size: A4; margin: 13mm 12mm 15mm;
  @bottom-left { content: "AI316B – SSED ESE | Online Bookstore Evidence – Rishabh Singh (202401100300201)"; font: 8pt Arial; color: #555; }
  @bottom-right { content: "Page " counter(page); font: 8pt Arial; color: #555; } }
body { font: 10pt/1.4 Arial, Helvetica, sans-serif; color: #1a1a1a; }
section { page-break-before: always; } section.cover { page-break-before: auto; }
h1 { text-align: center; color: #1f3864; font-size: 22pt; margin: 30px 0 4px; } h1.h1b { font-size: 18pt; margin-top: 6px; }
.sub { text-align: center; color: #555; margin-bottom: 18px; }
h2 { color: #1f3864; font-size: 14pt; margin: 6px 0 10px; } h4 { color: #1f3864; margin: 10px 0 4px; font-size: 10.5pt; }
table { border-collapse: collapse; width: 100%; font-size: 9pt; page-break-inside: avoid; }
th, td { border: 1px solid #a9b8d0; padding: 5px 7px; text-align: left; vertical-align: top; word-break: break-word; }
table.info th { width: 30%; background: #e9eef7; } table.check thead th { background: #dce6f2; }
table.check td:first-child { width: 6%; } td.done { text-align: center; color: #0a7d32; font-weight: bold; width: 7%; }
.keep { page-break-inside: avoid; } h2, h3, h4 { page-break-after: avoid; }
.instr { font-size: 9pt; margin: 10px 0; }
.item { margin: 0 0 16px; page-break-inside: avoid; }
.item h3 { font-size: 11pt; color: #1f3864; margin: 8px 0 3px; border-bottom: 1px solid #c9d3e3; padding-bottom: 3px; }
.no { display: inline-block; background: #1f3864; color: #fff; border-radius: 3px; padding: 0 6px; margin-right: 7px; }
.tick { float: right; color: #0a7d32; font-size: 9pt; }
.what { margin: 2px 0; color: #444; font-style: italic; font-size: 9pt; } .note { margin: 3px 0 5px; font-size: 9pt; }
img { width: 100%; border: 1px solid #b7c2d3; margin-top: 4px; max-height: 235mm; object-fit: contain; object-position: left top; }
.path { font: 7.5pt Menlo, monospace; color: #777; margin-bottom: 6px; }
.missing { color: #b00; font-weight: bold; }
code { font: 8.5pt Menlo, monospace; background: #f0f3f8; padding: 0 2px; }
"""
out = ROOT / "docs" / "SSED-ESE-SetA-Evidence.html"
out.parent.mkdir(exist_ok=True)
out.write_text(f'<!DOCTYPE html><html><head><meta charset="utf-8"><title>SSED ESE Set A – Evidence – Rishabh Singh</title><style>{CSS}</style></head><body>{"".join(body)}</body></html>')
missing = [s for _, items in SECTIONS for *_, shots, _n in items for s in shots if not (ROOT / "screenshots" / f"{s}.png").exists()]
print("wrote", out.relative_to(ROOT), "| missing screenshots:", missing or "none")
