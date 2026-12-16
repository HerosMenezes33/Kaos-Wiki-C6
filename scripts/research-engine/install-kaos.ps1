param(
    [string]$ResearchRoot = "D:\KAOS-Research",
    [string]$RequirementsFile = ""
)

$ErrorActionPreference = "Stop"
$VenvDir = Join-Path $ResearchRoot ".venv"
$PythonExe = Join-Path $VenvDir "Scripts\python.exe"

if (!(Test-Path $ResearchRoot)) {
    New-Item -ItemType Directory -Path $ResearchRoot | Out-Null
}
if (!(Test-Path $PythonExe)) {
    Write-Output "Creating Python virtual environment at $VenvDir..."
    python -m venv $VenvDir
}

if (-not [string]::IsNullOrWhiteSpace($RequirementsFile) -and (Test-Path $RequirementsFile)) {
    Write-Output "Installing verified lockfile $RequirementsFile..."
    & $PythonExe -m pip install -r $RequirementsFile
} else {
    $CorePkgs = @(
        "httpx[http2]", "aiohttp", "selectolax", "lxml", "trafilatura", "extruct",
        "warcio", "duckdb", "polars", "pydantic", "jsonschema", "deepdiff",
        "pypdf", "pdfplumber", "python-docx", "pillow", "blake3", "xxhash",
        "filelock", "tenacity", "psutil", "rich", "networkx", "rank-bm25",
        "trimesh", "shapely", "playwright", "yt-dlp", "pytest", "ruff"
    )
    Write-Output "Ensuring KAOS Research Engine V3 core packages in $VenvDir..."
    & $PythonExe -m pip install --upgrade @CorePkgs
}

Write-Output "Verifying environment via kaos doctor..."
& (Join-Path $PSScriptRoot "kaos.ps1") doctor
exit $LASTEXITCODE
