$ErrorActionPreference = 'Stop'
$port = 5320
if ($env:FRAMEPEG_PORT) { $port = [int]$env:FRAMEPEG_PORT }
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) {
  Add-Type -AssemblyName PresentationFramework
  [System.Windows.MessageBox]::Show('Node.js is needed to run Framepeg. Install it from nodejs.org, then try again.', 'Framepeg') | Out-Null
  exit 1
}
$busy = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($busy) {
  $old = Get-CimInstance Win32_Process -Filter "ProcessId=$($busy.OwningProcess)"
  if ($old.Name -eq 'node.exe' -and $old.CommandLine -match 'Framepeg') {
    Stop-Process -Id $old.ProcessId -Force
    Start-Sleep -Milliseconds 400
    $busy = $null
  }
}
if (-not $busy) {
  Start-Process -FilePath $node -ArgumentList "`"$PSScriptRoot\..\server\main.js`" $port --renew" -WindowStyle Hidden
  Start-Sleep -Milliseconds 900
}
Start-Process "http://localhost:$port"
