$ErrorActionPreference='Stop'
$linkPath = Join-Path ([Environment]::GetFolderPath('Startup')) 'EGS АutoGift.lnk'
if ($env:EG_START -eq 'status') {
  if (!(Test-Path -LiteralPath $linkPath)) { 'off'; return }
  $current = (New-Object -ComObject WScript.Shell).CreateShortcut($linkPath)
  if ($current.Arguments -like '*watch.ps1*') { 'legacy' } else { 'on' }
  return
}
if ($env:EG_START -eq '1') {
  $link = (New-Object -ComObject WScript.Shell).CreateShortcut($linkPath)
  $link.TargetPath = Join-Path (Split-Path $PSScriptRoot) 'EGS АutoGift.exe'
  $link.Arguments = '--background'
  $link.WorkingDirectory = $PSScriptRoot
  $link.Save()
} elseif (Test-Path -LiteralPath $linkPath) {
  Remove-Item -LiteralPath $linkPath
}
