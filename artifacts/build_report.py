from pathlib import Path
import sys

sys.path.insert(0, str(Path("artifacts/_vendor").resolve()))
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path.cwd()
OUT = ROOT / "REPORT.docx"
EVIDENCE = ROOT / "artifacts" / "evidence"


def add_hyperlink(paragraph, label, url):
    part = paragraph.part
    rel = part.relate_to(url, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink", is_external=True)
    link = OxmlElement("w:hyperlink")
    link.set(qn("r:id"), rel)
    run = OxmlElement("w:r")
    props = OxmlElement("w:rPr")
    color = OxmlElement("w:color")
    color.set(qn("w:val"), "0563C1")
    props.append(color)
    underline = OxmlElement("w:u")
    underline.set(qn("w:val"), "single")
    props.append(underline)
    run.append(props)
    text = OxmlElement("w:t")
    text.text = label
    run.append(text)
    link.append(run)
    paragraph._p.append(link)
    return link


def add_image(doc, filename, caption, width=6.25):
    path = EVIDENCE / filename
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(path), width=Inches(width))
    c = doc.add_paragraph(caption)
    c.alignment = WD_ALIGN_PARAGRAPH.CENTER
    c.runs[0].italic = True
    c.runs[0].font.size = Pt(9)


doc = Document()
section = doc.sections[0]
section.top_margin = Inches(0.65)
section.bottom_margin = Inches(0.65)
section.left_margin = Inches(0.7)
section.right_margin = Inches(0.7)
styles = doc.styles
styles["Normal"].font.name = "Aptos"
styles["Normal"].font.size = Pt(10)
styles["Title"].font.name = "Aptos Display"
styles["Title"].font.size = Pt(25)
styles["Heading 1"].font.name = "Aptos Display"
styles["Heading 1"].font.color.rgb = RGBColor(25, 50, 99)

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("ONLINE BOOKSTORE\nKUBERNETES & MONITORING LAB")
r.bold = True
r.font.size = Pt(24)
r.font.color.rgb = RGBColor(25, 50, 99)
p = doc.add_paragraph("Practical exam implementation evidence report")
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.runs[0].italic = True
p = doc.add_paragraph("Set A · SSED-ESE · 18 December 2026")
p.alignment = WD_ALIGN_PARAGRAPH.CENTER

doc.add_heading("Project summary", level=1)
doc.add_paragraph(
    "The supplied React, Express and PostgreSQL bookstore was containerized, published to Docker Hub, "
    "deployed to a local Kind Kubernetes cluster and verified through its application endpoints. "
    "Prometheus was deployed in Kind and scraped the backend by Kubernetes Service DNS plus the secure "
    "kubelet cAdvisor metrics proxy. Grafana ran locally and queried the in-cluster Prometheus through "
    "a port-forward, with a live dashboard and a controlled 5xx alert demonstration."
)
doc.add_paragraph("Application URL during verification: http://127.0.0.1:18080 (temporary kubectl port-forward).")

doc.add_heading("Verified scorecard", level=1)
doc.add_paragraph("This is an evidence scorecard for completed checks, not an examiner’s awarded mark.")
rows = [
    ("Q1 · Container builds", "PASS · Backend and multi-stage frontend images built."),
    ("Q1 · Registry publication", "PASS · Both version 1.0.0 images pushed to Docker Hub."),
    ("Q1 · Kubernetes resources", "PASS · Kind cluster, bookstore namespace, Deployments, Services and probes verified."),
    ("Q1 · Database persistence", "PASS · PostgreSQL Pod Ready and 1 Gi PVC Bound."),
    ("Q1 · Application demonstration", "PASS · Health, seeded catalogue, demo order and metrics verified through the Kubernetes frontend."),
    ("Q2 · Prometheus target", "PASS · bookstore-backend scrape target reported UP."),
    ("Q2 · PromQL and dashboard", "PASS · Request rate, status counts, backend process CPU and target availability displayed with data."),
    ("Q2 · Alerting", "PASS · 5xx rule loaded and became active after a controlled error burst."),
]
table = doc.add_table(rows=1, cols=2)
table.style = "Light Shading Accent 1"
table.rows[0].cells[0].text = "Deliverable"
table.rows[0].cells[1].text = "Verified outcome"
for a, b in rows:
    cells = table.add_row().cells
    cells[0].text = a
    cells[1].text = b

doc.add_heading("Published container images", level=1)
p = doc.add_paragraph("Backend: ")
add_hyperlink(p, "shadowbyte007/bookstore-backend:1.0.0", "https://hub.docker.com/r/shadowbyte007/bookstore-backend")
doc.add_paragraph("Digest: sha256:8203ed7fae8bbe0a209c9ec71f8f4e9e7f173684884a37a3630f91f6cffaa90e")
p = doc.add_paragraph("Frontend: ")
add_hyperlink(p, "shadowbyte007/bookstore-frontend:1.0.0", "https://hub.docker.com/r/shadowbyte007/bookstore-frontend")
doc.add_paragraph("Digest: sha256:8f391d8db616bfe935d03c6959a57cc52b1ca11d25cd4bc73a5d878f10a14bd2")

doc.add_heading("Application and cluster checks", level=1)
for item in [
    "Kind cluster: kind-bookstore, Kubernetes v1.36.1; control-plane node Ready.",
    "Namespace bookstore: frontend 2/2 Ready, backend 2/2 Ready, PostgreSQL 1/1 Ready.",
    "PVC postgres-data: Bound, 1 Gi, standard StorageClass.",
    "GET /health returned status=ok; GET /api/books returned the two seeded catalogue entries.",
    "POST /api/orders with bookIds [1] returned ‘Demo order accepted’ and an order ID.",
    "GET /metrics exposed http_requests_total with HTTP status labels.",
]:
    doc.add_paragraph(item, style="List Bullet")

doc.add_heading("Prometheus queries and alert", level=1)
prom_rows = [
    ("HTTP request rate", "sum(rate(http_requests_total[5m]))", "0.3105 requests/second in the captured sample"),
    ("Requests by status", "sum by (status_code) (http_requests_total)", "200: 139 · 500: 9 in the captured sample"),
    ("Bookstore container CPU", 'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))', "0.09476 CPU-seconds/second in the captured sample"),
    ("Backend target", 'up{job="bookstore-backend"}', "1 (UP)"),
]
t = doc.add_table(rows=1, cols=3)
t.style = "Light Shading Accent 1"
for i, label in enumerate(("Check", "PromQL", "Observed result")):
    t.rows[0].cells[i].text = label
for row in prom_rows:
    cells = t.add_row().cells
    for i, value in enumerate(row):
        cells[i].text = value

doc.add_paragraph(
    "Alert: Bookstore HTTP 5xx rate above 5 percent; Grafana evaluates every minute, requires the "
    "condition for 2 minutes, and requires traffic above 0.1 requests/second. Eighteen invalid-book "
    "requests generated controlled HTTP 500 responses; the observed error rate exceeded 5% and the "
    "Grafana rule entered the active state. External email delivery was not configured."
)
doc.add_paragraph(
    "Monitoring runtime note: Prometheus ran inside Kind and scraped backend.bookstore.svc.cluster.local:3000. "
    "Its cAdvisor job used the service-account token, CA bundle, and nodes/proxy RBAC to scrape the kubelet "
    "through the Kubernetes API. The dashboard CPU panel uses container_cpu_usage_seconds_total; blank "
    "container labels in Kind were populated from image labels after dropping pause-container series. "
    "Grafana ran in Docker Compose and used a Prometheus port-forward."
)

doc.add_heading("Reproduction URLs and files", level=1)
for label, url in [
    ("Bookstore frontend", "http://localhost:8080 (Compose) or the Kubernetes port-forward URL above"),
    ("Prometheus", "http://localhost:9090"),
    ("Grafana dashboard", "http://localhost:3001/d/online-bookstore/online-bookstore-monitoring"),
    ("Docker Hub backend", "https://hub.docker.com/r/shadowbyte007/bookstore-backend"),
    ("Docker Hub frontend", "https://hub.docker.com/r/shadowbyte007/bookstore-frontend"),
]:
    doc.add_paragraph(f"{label}: {url}", style="List Bullet")
doc.add_paragraph("Kubernetes manifests: k8s/ · Prometheus: prometheus/prometheus.yml · Dashboard: monitoring/grafana-dashboard.json · Alert rule: monitoring/grafana-alert.yaml")

doc.add_page_break()
doc.add_heading("Evidence gallery", level=1)
add_image(doc, "bookstore-kubernetes.png", "Live browser capture of the bookstore served through the Kubernetes frontend; seeded catalogue loaded.")
doc.add_page_break()
add_image(doc, "dockerhub_repo.png", "Docker Hub repository screenshot supplied by the submitter; retained unchanged and included as registry evidence.")
doc.add_page_break()
add_image(doc, "prometheus-target.png", "Live Prometheus Targets page showing the bookstore-backend scrape target.")
add_image(doc, "prometheus-query.png", "Live Prometheus UI showing the HTTP request-rate query and returned sample.", width=6.0)
add_image(doc, "prometheus-container-cpu-query.png", "Live Prometheus UI showing the required bookstore container CPU query and returned sample.", width=6.0)
doc.add_page_break()
add_image(doc, "grafana-dashboard.png", "Live Grafana Online Bookstore Monitoring dashboard with request rate, status codes, backend process CPU and target availability.")
doc.add_page_break()
add_image(doc, "grafana-alerting.png", "Live Grafana alert rules page showing the bookstore 5xx alert in Firing state after controlled test traffic.")
doc.add_page_break()
add_image(doc, "bookstore-browser.png", "Live browser capture of the verified local Compose storefront.")
doc.add_page_break()
add_image(doc, "verification-transcript.png", "Saved command output rendered as an image for legibility. This is not a live terminal screenshot.")

doc.save(OUT)
print(OUT)
