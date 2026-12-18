#Requires -Version 7.4
$ErrorActionPreference='Stop'
if (!$env:KUBECONFIG) { $env:KUBECONFIG="$HOME/.kube/seta.config" }
if ((kubectl config current-context) -ne 'kind-seta') { throw 'Expected kind-seta. Check KUBECONFIG.' }
if ((kubectl get nodes -o name) -join ',' -ne 'node/seta-control-plane') {throw 'Expected the single seta node.'}
Set-Location $PSScriptRoot
$PSNativeCommandUseErrorActionPreference=$true
