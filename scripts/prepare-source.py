from pathlib import Path

ui = Path("frontend/src/main.jsx")
source = ui.read_text()
ui.write_text(source.replace("'http://localhost:3000'", "''"))

api = Path("backend/src/server.js")
source = api.read_text()
marker = "app.get('/health',"
demo = """// Enabled only during the controlled Grafana alert demonstration.
if (process.env.ALERT_DEMO === 'true') {
  app.get('/api/demo-status', (_req, res) => res.status(503).json({ demo: true }));
}

"""
if demo not in source:
    if marker not in source:
        raise SystemExit("Could not locate the health route in Set A.")
    api.write_text(source.replace(marker, demo + marker, 1))
