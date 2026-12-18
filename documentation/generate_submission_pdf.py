from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Image,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / "documentation" / "evidence"
OUTPUT = ROOT / "202401100300252_SUDEEKSHA_SINGH.pdf"

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="TitleBlue", parent=styles["Title"], textColor=colors.HexColor("#1f4e79"), fontSize=22, leading=27, alignment=TA_CENTER, spaceAfter=12))
styles.add(ParagraphStyle(name="Section", parent=styles["Heading2"], textColor=colors.HexColor("#1f4e79"), fontSize=14, leading=18, spaceBefore=8, spaceAfter=7))
styles.add(ParagraphStyle(name="Small", parent=styles["BodyText"], fontSize=8.5, leading=11))
styles.add(ParagraphStyle(name="Evidence", parent=styles["BodyText"], fontSize=9, leading=12, textColor=colors.HexColor("#34495e")))
styles.add(ParagraphStyle(name="CellLabel", parent=styles["Small"], fontName="Helvetica-Bold", textColor=colors.HexColor("#1f4e79")))


def footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor("#d9e2f3"))
    canvas.line(18 * mm, 14 * mm, 192 * mm, 14 * mm)
    canvas.setFillColor(colors.HexColor("#5b6573"))
    canvas.setFont("Helvetica", 8)
    canvas.drawString(18 * mm, 9 * mm, "ESE Set A | Kubernetes Deployment & Monitoring | Sudeeksha Singh")
    canvas.drawRightString(192 * mm, 9 * mm, f"Page {doc.page}")
    canvas.restoreState()


def fit_image(path, max_width=174 * mm, max_height=205 * mm):
    image = Image(str(path))
    scale = min(max_width / image.imageWidth, max_height / image.imageHeight)
    image.drawWidth = image.imageWidth * scale
    image.drawHeight = image.imageHeight * scale
    return image


def info_table(rows):
    wrapped_rows = [[Paragraph(str(label), styles["CellLabel"]), Paragraph(str(value), styles["Small"])] for label, value in rows]
    table = Table(wrapped_rows, colWidths=[52 * mm, 116 * mm], hAlign="LEFT")
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#eaf2f8")),
        ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#1f4e79")),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME", (1, 0), (1, -1), "Helvetica"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#bdc9d6")),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return table


story = [
    Spacer(1, 10 * mm),
    Paragraph("ESE — Set A", styles["TitleBlue"]),
    Paragraph("Software Engineering and DevOps (AI316B)", ParagraphStyle(name="Subtitle", parent=styles["Heading2"], alignment=TA_CENTER, textColor=colors.HexColor("#455a64"), spaceAfter=6)),
    Paragraph("Deployment and Monitoring of an Online Bookstore", ParagraphStyle(name="DocTitle", parent=styles["Heading1"], alignment=TA_CENTER, fontSize=17, leading=22, textColor=colors.HexColor("#17202a"), spaceAfter=16)),
    Paragraph("1. Student Information", styles["Section"]),
    info_table([
        ["Full Name", "Sudeeksha Singh"],
        ["University Roll Number", "202401100300252"],
        ["Section", "D"],
        ["Branch", "CSEAI"],
        ["GitHub Username", "Sudeekshasingh-git"],
        ["Forked Repository", '<link href="https://github.com/Sudeekshasingh-git/SSED-ESE-Set-A" color="#1565c0">github.com/Sudeekshasingh-git/SSED-ESE-Set-A</link>'],
        ["Docker Hub Username", "sudeekshasingh"],
    ]),
    Spacer(1, 5 * mm),
    Paragraph("2. Docker Images Published", styles["Section"]),
    info_table([
        ["Frontend Image", '<link href="https://hub.docker.com/r/sudeekshasingh/bookstore-frontend" color="#1565c0">sudeekshasingh/bookstore-frontend:latest</link>'],
        ["Backend Image", '<link href="https://hub.docker.com/r/sudeekshasingh/bookstore-backend" color="#1565c0">sudeekshasingh/bookstore-backend:latest</link>'],
        ["Platforms", "linux/amd64 and linux/arm64 (multi-architecture images)"],
    ]),
    Spacer(1, 5 * mm),
    Paragraph("3. Q1 — Kubernetes Deployment and Application URLs", styles["Section"]),
    info_table([
        ["Cluster", "kind cluster (kind create cluster --name bookstore), Kubernetes v1.37.0"],
        ["Namespace", "bookstore"],
        ["Kubernetes Manifests", "k8s/00-namespace.yaml ... k8s/08-hpa.yaml"],
        ["Frontend URL", '<link href="https://opinion-wondering-fonts-breath.trycloudflare.com" color="#1565c0">https://opinion-wondering-fonts-breath.trycloudflare.com</link>'],
        ["Backend Health URL", '<link href="https://asian-oasis-talked-producing.trycloudflare.com/health" color="#1565c0">https://asian-oasis-talked-producing.trycloudflare.com/health</link>'],
        ["Other Exposure", "NodePort http://<node-ip>:30080; Ingress http://bookstore.local"],
        ["Persistence", "PVC bookstore-pgdata (1Gi, Bound); data survived PostgreSQL pod restart"],
        ["Verification", "All Pods Running/Ready; catalogue loads; book create returns 201; demo order returns 201"],
    ]),
    PageBreak(),
    Paragraph("4. Q2 — Monitoring, Dashboarding and Alerting", styles["Section"]),
    info_table([
        ["Metrics Endpoint", '<link href="https://asian-oasis-talked-producing.trycloudflare.com/metrics" color="#1565c0">bride-miami-adjustments-art.trycloudflare.com/metrics</link> (http_requests_total + process metrics)'],
        ["Prometheus Config", "prometheus/prometheus.yml (backend endpoints, cAdvisor, kube-state-metrics)"],
        ["Prometheus URL", '<link href="https://col-passport-ist-myrtle.trycloudflare.com/targets" color="#1565c0">https://col-passport-ist-myrtle.trycloudflare.com/targets</link>'],
        ["Grafana URL", '<link href="https://earnings-ali-stockholm-telephone.trycloudflare.com" color="#1565c0">https://earnings-ali-stockholm-telephone.trycloudflare.com</link> (admin / admin123)'],
        ["Dashboard URL", '<link href="https://earnings-ali-stockholm-telephone.trycloudflare.com/d/online-bookstore-monitoring/online-bookstore-monitoring" color="#1565c0">Online Bookstore Monitoring</link> — 5 panels; JSON export: grafana/bookstore-dashboard.json'],
        ["Alert Rule", "Bookstore HTTP 5xx Error Rate > 5% for 2 minutes, minimum-traffic guard; JSON export: grafana/alert-rule.json"],
        ["Alert Demonstration", "Controlled test via /api/simulate-error; 5xx rate ~9.7%; rule pending -> firing"],
    ]),
    Spacer(1, 4 * mm),
    Paragraph("5. PromQL Queries", styles["Section"]),
    Paragraph("1) HTTP request rate: <font face='Courier'>sum(rate(http_requests_total[5m]))</font>", styles["Small"]),
    Paragraph("2) Requests by status code: <font face='Courier'>sum by (status_code) (http_requests_total)</font>", styles["Small"]),
    Paragraph("3) Namespace container CPU: <font face='Courier'>sum(rate(container_cpu_usage_seconds_total{namespace=\"bookstore\", container!=\"\", container!=\"POD\"}[5m]))</font>", styles["Small"]),
    Spacer(1, 4 * mm),
    Paragraph("6. Evidence", styles["Section"]),
    Paragraph("Screenshots and command outputs are committed under documentation/evidence/ and shown on the following pages.", styles["Evidence"]),
    PageBreak(),
    Paragraph("Application Deployment Evidence", styles["TitleBlue"]),
    Paragraph("Frontend served from the Kubernetes cluster showing the book catalogue retrieved from the PostgreSQL-backed API.", styles["Evidence"]),
    Spacer(1, 4 * mm),
    fit_image(EVIDENCE / "app-frontend.png", max_height=150 * mm),
    PageBreak(),
    Paragraph("Prometheus Targets — All UP", styles["TitleBlue"]),
    Paragraph("Both backend Pod endpoints, kube-state-metrics, Kubernetes cAdvisor and Prometheus self-monitoring targets are UP.", styles["Evidence"]),
    Spacer(1, 4 * mm),
    fit_image(EVIDENCE / "prometheus-targets.png", max_height=210 * mm),
    PageBreak(),
    Paragraph("PromQL Query Outputs", styles["TitleBlue"]),
    SummaryQuery1 := Paragraph("Query 1 — sum(rate(http_requests_total[5m]))", styles["Evidence"]),
    fit_image(EVIDENCE / "promql-query1.png", max_height=74 * mm),
    Spacer(1, 3 * mm),
    Paragraph("Query 2 — sum by (status_code) (http_requests_total)", styles["Evidence"]),
    fit_image(EVIDENCE / "promql-query2.png", max_height=74 * mm),
    PageBreak(),
    Paragraph("PromQL Query Output — Container CPU", styles["TitleBlue"]),
    Paragraph("Query 3 — sum(rate(container_cpu_usage_seconds_total{namespace=\"bookstore\", container!=\"\", container!=\"POD\"}[5m]))", styles["Evidence"]),
    Spacer(1, 4 * mm),
    fit_image(EVIDENCE / "promql-query3.png", max_height=120 * mm),
    PageBreak(),
    Paragraph("Grafana Dashboard — Online Bookstore Monitoring", styles["TitleBlue"]),
    Paragraph("Panels: HTTP Request Rate, HTTP Requests Grouped by Status Code, Backend CPU Usage, Backend Pod Availability, HTTP 5xx Error Rate (%).", styles["Evidence"]),
    Spacer(1, 4 * mm),
    fit_image(EVIDENCE / "grafana-dashboard.png", max_height=210 * mm),
    PageBreak(),
    Paragraph("Grafana Alert Rule — Firing", styles["TitleBlue"]),
    Paragraph("Rule: Bookstore HTTP 5xx Error Rate > 5% — evaluated every 1 minute, for 2 minutes, demonstrated in Firing state at 9.68794% error rate.", styles["Evidence"]),
    Spacer(1, 4 * mm),
    fit_image(EVIDENCE / "grafana-alert-rule.png", max_height=210 * mm),
    PageBreak(),
    Paragraph("Declaration", styles["Section"]),
    Paragraph('"This submission is my own work. I have containerized the Online Bookstore application, deployed it on Kubernetes, configured Prometheus monitoring and a Grafana dashboard, executed the required PromQL queries, and configured and tested the 5xx error-rate alert rule."', ParagraphStyle(name="Declaration", parent=styles["BodyText"], fontSize=11, leading=16, textColor=colors.HexColor("#263238"), borderColor=colors.HexColor("#9fbad0"), borderWidth=1, borderPadding=10, backColor=colors.HexColor("#f7fbff"))),
    Spacer(1, 16 * mm),
    Paragraph("Sudeeksha Singh", styles["Heading3"]),
    Paragraph("Roll No. 202401100300252 | Section D | CSEAI", styles["BodyText"]),
    Paragraph("GitHub: github.com/Sudeekshasingh-git | Docker Hub: hub.docker.com/u/sudeekshasingh", styles["Small"]),
]

doc = SimpleDocTemplate(str(OUTPUT), pagesize=A4, rightMargin=18 * mm, leftMargin=18 * mm, topMargin=17 * mm, bottomMargin=20 * mm, title="ESE Set A Submission - Sudeeksha Singh", author="Sudeeksha Singh")
doc.build(story, onFirstPage=footer, onLaterPages=footer)
print(OUTPUT)
