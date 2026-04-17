param(
  [string]$DeckPath = ".\\output\\gridlight-reaction-portfolio.pptx",
  [string]$OutputDir = ".\\output\\rendered"
)

$resolvedDeck = Resolve-Path $DeckPath
$resolvedOutput = Join-Path (Get-Location) $OutputDir

New-Item -ItemType Directory -Force -Path $resolvedOutput | Out-Null

$powerPoint = New-Object -ComObject PowerPoint.Application
$powerPoint.Visible = -1

try {
  $presentation = $powerPoint.Presentations.Open($resolvedDeck.Path, $true, $false, $false)
  try {
    $presentation.Export($resolvedOutput, "PNG", 1920, 1080)
  }
  finally {
    $presentation.Close()
  }
}
finally {
  $powerPoint.Quit()
  [System.Runtime.Interopservices.Marshal]::ReleaseComObject($powerPoint) | Out-Null
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}
