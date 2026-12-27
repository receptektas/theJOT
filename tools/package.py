"""Package a fresh Chromium build with stable file order, times and permissions."""
import json
import subprocess
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parent.parent
subprocess.run(["bash", "tools/build.sh"], cwd=root, check=True)
source = root / "build" / "chromium"
version = json.loads((source / "manifest.json").read_text())["version"]
dest = source.parent / f"theJOT-{version}-chromium.zip"
files = sorted(p for p in source.rglob("*") if p.is_file())
with ZipFile(dest, "w") as archive:
    for path in files:
        entry = ZipInfo(path.relative_to(source).as_posix(), (2020, 1, 1, 0, 0, 0))
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
with ZipFile(dest) as archive:
    assert len(archive.namelist()) == len(files)
    for path in files:
        assert archive.read(path.relative_to(source).as_posix()) == path.read_bytes()
print(dest.name, len(files), "verified files")
