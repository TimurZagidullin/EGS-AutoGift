$ErrorActionPreference = 'Stop'
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null
[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] > $null
$doc = New-Object Windows.Data.Xml.Dom.XmlDocument
$msg = [Security.SecurityElement]::Escape($env:EG_MSG)
$link = [Security.SecurityElement]::Escape($env:EG_URL)
$doc.LoadXml("<toast activationType='protocol' launch='$link'><visual><binding template='ToastGeneric'><text>EGS АutoGift</text><text>$msg</text></binding></visual><actions><action content='Epic Games Store' activationType='protocol' arguments='$link'/></actions></toast>")
$toast = [Windows.UI.Notifications.ToastNotification]::new($doc)
$app = (Get-StartApps | Where-Object { $_.AppID -like '*WindowsPowerShell*v1.0*powershell.exe' } | Select-Object -First 1).AppID
if (!$app) { $app = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe' }
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($app).Show($toast)
