from pathlib import Path
import argparse, secrets, subprocess, json, re


def run(*args, data=None):
    subprocess.run(args, input=data, text=True, check=True)

def apply(path):
    run('kubectl', 'apply', '-f', str(path))

def deploy(owner, tag, cert=None):
    apply('k8s/00-namespace.yaml')
    sources = {'prom-config':'prometheus/prometheus.yml','panels':'grafana/dashboard.json',
               'datasources':'grafana/source.yaml','dashboards':'grafana/provider.yaml',
               'alerting':'grafana/alert.yaml'}
    for key, source in sources.items():
        path = Path(source)
        config = dict(apiVersion='v1',kind='ConfigMap',metadata=dict(name=key,namespace='bookstore'),
                      data={path.name:path.read_text()})
        if key == 'prom-config' and cert:
            config['data']['node.crt'] = Path(cert).read_text()
            config['data'][path.name] = config['data'][path.name].replace(
                '/var/run/secrets/kubernetes.io/serviceaccount/ca.crt',
                '/etc/prometheus/node.crt\n      server_name: ese-bookstore-control-plane')
        run('kubectl','apply','-f','-',data=json.dumps(config))
    for template in sorted(Path('k8s').glob('*.yaml')):
        if template.name.startswith('00'):
            continue
        content = template.read_text()
        if template.name.startswith('02'):
            existing = subprocess.check_output(['kubectl','-n','bookstore','get','secret','credentials','--ignore-not-found','-o','name'])
            if existing.strip():
                continue
            content = content.replace('__PASSWORD__', secrets.token_hex(24))
            content += '  GRAFANA_PASSWORD: ' + secrets.token_hex(24) + '\n'
        for service in ('backend','frontend'):
            name = 'bookstore-' + service
            content = content.replace(name + ':v1', owner + '/' + name + ':' + tag)
        run('kubectl','apply','-f','-',data=content)
    for name in ['postgres','backend','frontend','prometheus','grafana']:
        run('kubectl','-n','bookstore','rollout','status','deployment/'+name,'--timeout=180s')
    run('kubectl','-n','bookstore','get','pods,svc,pvc')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('owner',help='Docker Hub username')
    parser.add_argument('tag')
    parser.add_argument('--publish',action='store_true')
    parser.add_argument("--kind-cert")
    args = parser.parse_args()
    if not re.fullmatch('[a-z0-9_-]+',args.owner) or not re.fullmatch('[a-zA-Z0-9_][a-zA-Z0-9_.-]*',args.tag):
        parser.error('Invalid image owner or tag')
    if args.publish:
        for service in ['backend','frontend']:
            image = f'{args.owner}/bookstore-{service}:{args.tag}'
            run('docker','build','-t',image,service)
            run('docker','push',image)
            print(f'https://hub.docker.com/r/{args.owner}/bookstore-{service}/tags')
    deploy(args.owner,args.tag,args.kind_cert)
