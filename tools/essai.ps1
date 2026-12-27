# Installe le jeu, ouvre ses trois mondes et la webcam, puis le désinstalle, comme quelqu'un le ferait.
#   pwsh tools/essai.ps1 -Msi release/Vasistas.msi
param([Parameter(Mandatory)][string]$Msi, [string]$Folder = 'essai')
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $Folder | Out-Null
function Assert($ok, $message) { if (-not $ok) { throw $message } }
function Msiexec($verb) {
    $done = Start-Process msiexec -ArgumentList "$verb `"$(Resolve-Path $Msi)`" /qn /l*v `"$Folder\msi.log`"" -Wait -PassThru
    if ($done.ExitCode) { Get-Content "$Folder\msi.log" -Tail 60 }
    Assert ($done.ExitCode -eq 0) "msiexec $verb a échoué : $($done.ExitCode)"
}

Msiexec '/i'
$game = "$env:ProgramFiles\Vasistas\vasistas.exe"
Assert (Test-Path $game) "il manque $game"

# Pas de webcam ni de carte graphique ici : une fausse webcam, et le rendu logiciel.
# WebView2 ignore ici sa variable d'environnement : on passe par la stratégie de la machine, retirée à la fin.
$arguments = '--remote-debugging-port=9222 --use-fake-device-for-media-stream --use-fake-ui-for-media-stream --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist'
$policy = 'HKLM:\Software\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'
if (-not (Test-Path $policy)) { New-Item -Force $policy | Out-Null }
Set-ItemProperty $policy -Name 'vasistas.exe' -Value $arguments
$run = Start-Process $game -PassThru
try {
    node tools/essai.mjs $Folder
    Assert ($LASTEXITCODE -eq 0) 'le jeu ne passe pas son essai'
} finally {
    Remove-ItemProperty $policy -Name 'vasistas.exe'
    if (-not $run.HasExited) { Stop-Process $run -Force }
}
Start-Sleep 2

Msiexec '/x'
Assert (-not (Test-Path $game)) "$game est resté"
'Installé, joué et désinstallé.'
