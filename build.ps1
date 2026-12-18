param([ValidateSet('audit','v1')][string]$Tag='audit')
. "$PSScriptRoot/context.ps1"
foreach($name in 'api','web'){
 $dir=if($name -eq 'api'){'backend'}else{'frontend'}
 $image="localhost:5000/seta-$name`:$Tag"
 docker build --progress=plain -t $image $dir
 docker push $image
 docker pull $image
}
