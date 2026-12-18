# Evidence checklist

Screenshots are submitted with the PDF report on Moodle and are not committed to this repository. This is the list of evidence they cover.

## Q1
- [ ] `q1-docker-hub-backend.png`, `q1-docker-hub-frontend.png`: Docker Hub repo pages with the 1.0.0 tag
- [ ] `q1-kubectl-get-pods.png`: `kubectl get pods -n bookstore`
- [ ] `q1-kubectl-get-svc.png`: `kubectl get svc -n bookstore`
- [ ] `q1-kubectl-get-pvc.png`: `kubectl get pvc -n bookstore` (Bound)
- [ ] `q1-catalogue.png`: browser at http://localhost:8080 with both books
- [ ] `q1-demo-order.png`: "Demo order accepted" alert

## Q2
- [ ] `q2-metrics-endpoint.png`: output of `curl localhost:8080/metrics` showing `http_requests_total`
- [ ] `q2-prometheus-targets.png`: `bookstore-backend` UP
- [ ] `q2-query1.png`, `q2-query2.png`, `q2-query3.png`: the three PromQL results
- [ ] `q2-dashboard.png`: all five panels with data
- [ ] `q2-alert-rule.png`: rule configuration (Normal)
- [ ] `q2-alert-pending.png`, `q2-alert-firing.png`: from the controlled test
- [ ] `grafana/online-bookstore-dashboard.json` committed
