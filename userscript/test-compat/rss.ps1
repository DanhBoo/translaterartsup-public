param($engine, $out)
$peak = 0; $names = @{}
while ($true) {
  $ps = Get-Process | Where-Object { $_.Path -and $_.Path -like '*test-compat\browsers*' }
  $sum = ($ps | Measure-Object -Property WorkingSet64 -Sum).Sum
  if ($sum -gt $peak) { $peak = $sum }
  $ps | ForEach-Object { $names[$_.ProcessName] = 1 }
  "$peak $($names.Keys -join ',') cur=$sum" | Set-Content $out
  Start-Sleep -Milliseconds 500
}
