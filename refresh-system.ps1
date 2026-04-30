$ErrorActionPreference = "Stop"

param(
  [switch]$StartServers = $true,
  [switch]$ClearUploads = $true,
  [switch]$WipeConfig = $false
)

$root = $PSScriptRoot

function Stop-PortProcess {
  param([int]$Port)
  try {
    $pids = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($pid in $pids) {
      if ($pid -and $pid -ne 0) {
        Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
      }
    }
  } catch {
  }
}

Stop-PortProcess -Port 3000
Stop-PortProcess -Port 4000

$args = @("scripts/refresh-system.js", "--yes")
if ($ClearUploads) { $args += "--clear-uploads" }
if ($WipeConfig) { $args += "--wipe-config" }

Push-Location $root
node @args
Pop-Location

if ($StartServers) {
  Start-Process -WorkingDirectory $root -FilePath "powershell" -ArgumentList @("-NoExit", "-Command", "npm run dev:clean")
  Start-Process -WorkingDirectory (Join-Path $root "mobile-specs-api") -FilePath "powershell" -ArgumentList @("-NoExit", "-Command", "npm run dev")
}

