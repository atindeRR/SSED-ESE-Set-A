# Bookstore High HTTP 5xx Error Rate

[Grafana rule](http://127.0.0.1:13000/alerting/grafana/bookstore-high-5xx/view) · [Verification log](../../Q2-Part-C-verification.txt) · Screenshots are submitted separately in the practical report.

Run in Ubuntu WSL from the project root with the Q1 and Q2 forwards running. Apply the dedicated group with `python3 grafana/alerts/apply.py`. It reads the existing Grafana admin Secret in memory. No notification integration is added.

A uses the requested five-minute percentage with a zero fallback while no 5xx counter exists. B measures all backend requests, including probes and scrapes. The observed background was about 0.4 requests/s. C requires both a strict rate above 5% and at least 0.5 requests/s (150 per five minutes). Low-volume incidents can therefore be suppressed. Missing data is treated as OK for this error-rate rule. Evaluation runs every 30 seconds with a two-minute pending period.

## Controlled local demonstration

Run only one test at a time. Check the current state with `python3 grafana/alerts/status.py`. To repeat, ensure the previous run ended and remove the STOP marker if present. Run `python3 -B grafana/alerts/test.py`. Every five seconds it reads the catalogue and submits a book with a nonnumeric price that PostgreSQL rejects. The application returns a genuine HTTP 500 without inserting a book. The test checks for catalogue changes. It stops after at most 180 cycles or 15 minutes.

Capture the rule header for Pending and Firing. The query preview can show a true condition while the rule is still Pending. After capturing Firing run `touch grafana/alerts/STOP` in another terminal. Allow around five minutes plus an evaluation interval for the sliding window. Check the rule state and confirm successful catalogue reads. The log shows the last Grafana evaluation time alongside separately sampled live Prometheus values.
