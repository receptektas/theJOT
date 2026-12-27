"""Build a portable development ZIP and reject common Xcode metadata leaks."""
import hashlib
from pathlib import Path
import stat
import sys
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

stage, target = map(Path, sys.argv[1:])
required = ("START-HERE.md", "Temporary Extension/manifest.json",
            "Temporary Extension/THIRD_PARTY_NOTICES.md", "Temporary Extension/LICENSE",
            "theJOT.app/Contents/MacOS/theJOT",
            "theJOT.app/Contents/PlugIns/theJOT Extension.appex/Contents/MacOS/theJOT Extension")
files = {}
for path in sorted(stage.rglob("*")):
    name = path.relative_to(stage).as_posix()
    if path.is_symlink() or path.name.startswith(".") or path.suffix in {
        ".p12", ".pem", ".dSYM", ".provisionprofile", ".mobileprovision", ".xcuserdatad"
    }:
        raise ValueError(f"Unexpected development artifact {name}")
    if path.is_file():
        content = path.read_bytes()
        for marker in [b"/Users/", b"/private/var/", b"DerivedData/", b"-----BEGIN PRIVATE KEY-----"]:
            if marker in content or marker.decode().encode("utf-16le") in content:
                raise ValueError(f"Review local data in {name}")
        files[name] = path

if not set(required).issubset(files):
    raise ValueError("Missing package entries")
with ZipFile(target, "w") as archive:
    for name, path in files.items():
        info = ZipInfo(f"{stage.name}/{name}", (2020, 1, 1, 0, 0, 0))
        info.create_system = 3
        mode = 0o755 if "/Contents/MacOS/" in name else 0o644
        info.external_attr = (stat.S_IFREG | mode) << 16
        archive.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
with ZipFile(target) as archive:
    if archive.testzip() is not None or len(archive.namelist()) != len(files):
        raise ValueError("Archive verification failed")
print(hashlib.sha256(target.read_bytes()).hexdigest(), target.name)
