[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$ErrorActionPreference = 'Stop'
$ids = foreach ($ip in @('1.1.1.1','8.8.8.8','208.67.222.222')) {
  $route = Find-NetRoute -RemoteIPAddress $ip | Where-Object { $_.DestinationPrefix } | Select-Object -First 1
  if (!$route) { throw 'No IPv4 route' }
  $adapter = Get-NetAdapter -IncludeHidden | Where-Object { $_.ifIndex -eq $route.InterfaceIndex } | Select-Object -First 1
  if ($adapter.Status -ne 'Up') { throw 'Network unavailable' }
  $adapter.Name
}
if (@($ids | Select-Object -Unique).Count -ne 1) { throw 'Mixed routes' }
$ids[0]
