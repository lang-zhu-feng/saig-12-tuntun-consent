param([switch]$Stop)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$port=8612
if($env:TUNTUN_PORT){$port=[int]$env:TUNTUN_PORT}
if($port -lt 1024 -or $port -gt 65535){throw 'Choose a port from 1024 to 65535.'}
$pidDir=$env:LOCALAPPDATA
if($env:TUNTUN_DATA){$pidDir=$env:TUNTUN_DATA}
$pidName=if($port -eq 8612){'tt12-local.pid'}else{"tt12-$port.pid"}
$pidPath=Join-Path $pidDir $pidName
$url="http://127.0.0.1:$port"
function Test-TuntunReady {
  try {return (Invoke-RestMethod -Uri "$url/health" -TimeoutSec 2) -eq 'tuntun12-ready'} catch {return $false}
}
if($Stop){
  if(!(Test-Path -LiteralPath $pidPath)){throw 'No local launcher PID. For a foreground server use Ctrl+C.'}
  $expected=[int](Get-Content -LiteralPath $pidPath)
  $owner=Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  if($owner.OwningProcess -ne $expected -or (Get-Process -Id $expected).Name -ne 'node' -or !(Test-TuntunReady)){
    throw 'Service identity mismatch. No process was stopped.'
  }
  Stop-Process -Id $expected
  Remove-Item -LiteralPath $pidPath
  exit 0
}
if(!(Test-TuntunReady)){
  $exe=$null
  foreach($node in @('node.exe',(Join-Path $env:ProgramFiles 'nodejs\node.exe'))){
    $command=Get-Command $node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if($command -and [int](& $command.Source -p 'process.versions.node.split(String.fromCharCode(46))[0]') -ge 24){$exe=$command.Source;break}
  }
  if(!$exe){throw 'Install Node.js 24 or later and add node.exe to PATH.'}
  $proc=Start-Process -PassThru -FilePath $exe -ArgumentList 'server.cjs' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden
  for($i=0;$i -lt 40;$i++){Start-Sleep -Milliseconds 200; if($proc.HasExited -or (Test-TuntunReady)){break}}
  if($proc.HasExited -or !(Test-TuntunReady)){throw 'Could not start. Check the port and data folder, or run node server.cjs for details.'}
  $proc.Id | Set-Content -Encoding ascii -LiteralPath $pidPath
}
if((Invoke-RestMethod -Uri "$url/release" -TimeoutSec 3).release -ne 9){throw 'A different version is running. Stop it before upgrading.'}
if(!$env:TUNTUN_HEADLESS){Start-Process $url}
Write-Host $url
