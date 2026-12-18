const queries = {
  requestRate: 'sum(rate(http_requests_total[5m]))',
  byStatus: 'sum by (status_code) (http_requests_total)',
  cpu: 'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))',
  backendCpu: 'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))',
  ready: 'kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}',
  errorRate: `(
  sum(rate(http_requests_total{status_code=~"5.."}[5m]))
  /
  clamp_min(sum(rate(http_requests_total[5m])), 0.001)
) * 100
and on()
(sum(rate(http_requests_total[5m])) > 0.05)`,
};

for (const [name, query] of Object.entries(queries)) {
  const url = 'http://localhost:30090/api/v1/query?query=' + encodeURIComponent(query);
  const body = await (await fetch(url)).json();
  const sample = body.status === 'success'
    ? JSON.stringify(body.data.result).slice(0, 400)
    : body.error;
  console.log(`\n${name}: ${body.status} ${sample}`);
}

const rules = await (await fetch('http://localhost:30030/api/prometheus/grafana/api/v1/rules', {
  headers: { Authorization: 'Basic ' + Buffer.from('admin:admin').toString('base64') },
})).json();
for (const group of rules.data?.groups || []) {
  for (const rule of group.rules || []) {
    console.log(`\nrule ${rule.name} state=${rule.state} health=${rule.health} type=${rule.type}`);
    if (rule.lastError) console.log('lastError', rule.lastError);
  }
}
