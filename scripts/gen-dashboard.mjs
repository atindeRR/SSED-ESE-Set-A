// Generates grafana/dashboards/online-bookstore.json (run: node scripts/gen-dashboard.mjs)
import { writeFileSync } from 'node:fs';
const ds = { type: 'prometheus', uid: 'prometheus' };
let id = 0;
const panel = (title, type, gridPos, targets, extra = {}) => ({
  id: ++id, title, type, gridPos, datasource: ds,
  targets: targets.map((t, i) => ({ datasource: ds, refId: String.fromCharCode(65 + i), ...t })),
  ...extra,
});
const ts = (unit, extraDefaults = {}) => ({
  fieldConfig: { defaults: { unit, custom: { lineWidth: 2, fillOpacity: 10, showPoints: 'never' }, ...extraDefaults }, overrides: [] },
  options: { legend: { displayMode: 'list', placement: 'bottom' }, tooltip: { mode: 'multi' } },
});
const panels = [
  panel('HTTP Request Rate (req/s)', 'timeseries', { x: 0, y: 0, w: 12, h: 8 }, [
    { expr: 'sum(rate(http_requests_total[5m]))', legendFormat: 'all requests' },
    { expr: 'sum(rate(http_requests_total{route!~"/metrics|/health"}[5m]))', legendFormat: 'user traffic (excl. /metrics, /health)' },
  ], { description: 'Query 1: per-second HTTP request rate across all backend Pods, averaged over 5 minutes.', ...ts('reqps') }),
  panel('HTTP Requests by Status Code (total)', 'barchart', { x: 12, y: 0, w: 12, h: 8 }, [
    { expr: 'sum by (status_code) (http_requests_total)', legendFormat: '{{status_code}}', instant: true, format: 'table' },
  ], {
    description: 'Query 2: cumulative request count since Pod start, grouped by HTTP status code.',
    fieldConfig: { defaults: { unit: 'short', color: { mode: 'palette-classic' } }, overrides: [] },
    options: { xField: 'status_code', orientation: 'auto', showValue: 'always', legend: { showLegend: false } },
    transformations: [{ id: 'organize', options: { excludeByName: { Time: true } } }],
  }),
  panel('Request Rate by Status Code (req/s)', 'timeseries', { x: 0, y: 8, w: 12, h: 8 }, [
    { expr: 'sum by (status_code) (rate(http_requests_total[5m]))', legendFormat: '{{status_code}}' },
  ], ts('reqps')),
  panel('HTTP 5xx Error Rate (%)', 'timeseries', { x: 12, y: 8, w: 12, h: 8 }, [
    { expr: '(sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total{route!~"/metrics|/health"}[5m])), 0.001) * 100', legendFormat: '5xx error %' },
  ], {
    description: 'Same expression the "Bookstore High 5xx Error Rate" alert evaluates; red line = 5% threshold.',
    ...ts('percent', { min: 0, thresholds: { mode: 'absolute', steps: [{ color: 'green', value: null }, { color: 'red', value: 5 }] } }),
    fieldConfig: { defaults: { unit: 'percent', min: 0, custom: { lineWidth: 2, fillOpacity: 10, showPoints: 'never', thresholdsStyle: { mode: 'line' } },
      thresholds: { mode: 'absolute', steps: [{ color: 'green', value: null }, { color: 'red', value: 5 }] } }, overrides: [] },
  }),
  panel('Backend CPU Usage (cores)', 'timeseries', { x: 0, y: 16, w: 12, h: 8 }, [
    { expr: 'sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))', legendFormat: '{{pod}}' },
    { expr: 'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))', legendFormat: 'all bookstore containers (Query 3)' },
  ], { description: 'cAdvisor CPU usage of backend containers; the last series is Query 3 (whole namespace).', ...ts('short') }),
  panel('Backend Memory Usage', 'timeseries', { x: 12, y: 16, w: 12, h: 8 }, [
    { expr: 'sum by (pod) (container_memory_working_set_bytes{namespace="bookstore", container="backend"})', legendFormat: '{{pod}}' },
  ], ts('bytes')),
  panel('Backend Pods Ready', 'stat', { x: 0, y: 24, w: 8, h: 6 }, [
    { expr: 'sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})', legendFormat: 'ready', instant: true },
  ], {
    description: 'Number of backend Pods whose Ready condition is true (kube-state-metrics).',
    fieldConfig: { defaults: { unit: 'short', thresholds: { mode: 'absolute', steps: [{ color: 'red', value: null }, { color: 'orange', value: 1 }, { color: 'green', value: 2 }] } }, overrides: [] },
    options: { colorMode: 'background', graphMode: 'none', reduceOptions: { calcs: ['lastNotNull'], fields: '', values: false } },
  }),
  panel('Backend Deployment Availability', 'gauge', { x: 8, y: 24, w: 8, h: 6 }, [
    { expr: 'kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"} / kube_deployment_spec_replicas{namespace="bookstore", deployment="backend"} * 100', legendFormat: 'available %', instant: true },
  ], {
    fieldConfig: { defaults: { unit: 'percent', min: 0, max: 100, thresholds: { mode: 'absolute', steps: [{ color: 'red', value: null }, { color: 'orange', value: 50 }, { color: 'green', value: 100 }] } }, overrides: [] },
    options: { reduceOptions: { calcs: ['lastNotNull'], fields: '', values: false } },
  }),
  panel('Backend Scrape Target Up', 'stat', { x: 16, y: 24, w: 8, h: 6 }, [
    { expr: 'up{job="bookstore-backend"}', legendFormat: '{{pod}}', instant: true },
  ], {
    fieldConfig: { defaults: { mappings: [{ type: 'value', options: { 0: { text: 'DOWN', color: 'red' }, 1: { text: 'UP', color: 'green' } } }], thresholds: { mode: 'absolute', steps: [{ color: 'red', value: null }, { color: 'green', value: 1 }] } }, overrides: [] },
    options: { colorMode: 'background', graphMode: 'none', reduceOptions: { calcs: ['lastNotNull'], fields: '', values: false } },
  }),
];
const dashboard = {
  uid: 'online-bookstore', title: 'Online Bookstore Monitoring', tags: ['bookstore', 'kubernetes'],
  timezone: 'browser', schemaVersion: 39, version: 1, editable: true, refresh: '10s',
  time: { from: 'now-30m', to: 'now' }, panels,
};
writeFileSync(new URL('../grafana/dashboards/online-bookstore.json', import.meta.url), JSON.stringify(dashboard, null, 2) + '\n');
console.log(`wrote ${panels.length} panels`);
