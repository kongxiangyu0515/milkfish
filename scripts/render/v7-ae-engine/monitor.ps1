param([string]$dest,[string]$project,[string]$comp,[string]$output,[string]$exe)
if ($args.Count) { throw 'Unexpected monitor arguments' }

# Windows PowerShell 5.1 joins ArgumentList with spaces. Quote each value once
# and reject characters that can break out of its closing delimiter.
function Format-AeArgument([string]$value) {
  if ([string]::IsNullOrWhiteSpace($value) -or $value -match '^\s*-|["\x00-\x1f\x7f-\x9f\u2028\u2029]|\\\s*$') {
    throw 'Invalid aerender argument'
  }
  return '"{0}"' -f $value
}
$arguments = @(
  '-mem_usage', '15', '32',
  '-project', (Format-AeArgument $project),
  '-comp', (Format-AeArgument $comp),
  '-output', (Format-AeArgument $output)
)
$null = Format-AeArgument $exe
$null = Format-AeArgument $dest
$binary = Get-Item -LiteralPath $exe -ErrorAction Stop
if ($binary -isnot [IO.FileInfo] -or $binary.Name -ine 'aerender.exe') { throw 'Expected aerender.exe' }
if ($project -notmatch '\.aepx?$' -or (Get-Item -LiteralPath $project -ErrorAction Stop) -isnot [IO.FileInfo]) {
  throw 'Expected existing AEP file'
}
$log="$dest.stdout"
if(Test-Path -LiteralPath $output){throw "Output already exists"}
$timer=[Diagnostics.Stopwatch]::StartNew()
$p=Start-Process -FilePath $binary.FullName -ArgumentList $arguments -WindowStyle Hidden -RedirectStandardOutput $log -RedirectStandardError "$dest.stderr" -PassThru -ErrorAction Stop
$null=$p.Handle
$worker=$null
$done=$null
while(!$p.HasExited){
 Start-Sleep -Seconds 2
 if(!$worker){
   $pidAE=Get-CimInstance Win32_Process -Filter "ParentProcessId=$($p.Id)" | Where-Object {$_.Name -like 'AfterFX*'} | Select-Object -First 1 -ExpandProperty ProcessId
   if($pidAE){$worker=Get-Process -Id $pidAE}
 }
 if($worker -and !$worker.HasExited){
   $worker.Refresh()
   "$([int]$timer.Elapsed.TotalSeconds) $($worker.Id) $($worker.CPU) $($worker.WorkingSet64) $($worker.PrivateMemorySize64) $($worker.MainWindowHandle)" |Add-Content -LiteralPath "$dest.tsv"
 }
 $tail=Get-Content -LiteralPath $log -Tail 10 -Encoding Default
 # ASCII source also works under Windows PowerShell 5.1 without a UTF-8 BOM.
 if(!$done -and ($tail -match 'Elapsed|\u5df2\u7528\u603b\u65f6\u95f4|\u5b8c\u6210\u7684\u5408\u6210|Finished composition')){$done=$timer.Elapsed.TotalSeconds}
 if(($done -and $timer.Elapsed.TotalSeconds-$done -gt 18) -or $timer.Elapsed.TotalSeconds -gt 3600){
   if($worker -and !$worker.HasExited){$worker.Kill()}
   if(!$p.WaitForExit(5000)){$p.Kill()}
   throw "AE shutdown timeout, inspect output and logs"
 }
}
"Elapsed $($timer.Elapsed.TotalSeconds) exit $($p.ExitCode)"
exit $p.ExitCode
