"""Gets a MongoDB server program (mongod) the first time, so nothing has to be installed by hand.

It is downloaded once from mongodb.org (about 80-600 MB depending on the system) and kept in
~/.cache/mongodb-binaries, shared by every copy of the project on this computer.
"""
import os
import platform
import shutil
import stat
import sys
import tarfile
import tempfile
import urllib.request
import zipfile
from pathlib import Path

VERSION = "7.0.24"  # the version the saved data in api/.data/db was made with
CACHE = Path(os.getenv("MONGO_BINARIES_DIR") or Path.home() / ".cache" / "mongodb-binaries")


def _linux_build():
    """The MongoDB build that matches this Linux (Ubuntu 22.04's works on most others)."""
    info = {}
    try:
        for line in Path("/etc/os-release").read_text().splitlines():
            key, _, value = line.partition("=")
            info[key] = value.strip('"')
    except OSError:
        pass
    distro, version = info.get("ID", ""), info.get("VERSION_ID", "")
    if distro == "ubuntu" and version.startswith("20."):
        return "ubuntu2004"
    if distro == "debian" and version.startswith("11"):
        return "debian11"
    if distro == "debian" and version.startswith("12"):
        return "debian12"
    return "ubuntu2204"


def _download_url():
    machine = platform.machine().lower()
    arm = machine in ("arm64", "aarch64")
    if sys.platform == "win32":
        return f"https://fastdl.mongodb.org/windows/mongodb-windows-x86_64-{VERSION}.zip"
    if sys.platform == "darwin":
        return f"https://fastdl.mongodb.org/osx/mongodb-macos-{'arm64' if arm else 'x86_64'}-{VERSION}.tgz"
    return f"https://fastdl.mongodb.org/linux/mongodb-linux-{'aarch64' if arm else 'x86_64'}-{_linux_build()}-{VERSION}.tgz"


def _already_here():
    """A mongod of this version that was downloaded before (also by the older Node.js version of the app)."""
    if os.getenv("MONGOD_PATH") and Path(os.environ["MONGOD_PATH"]).is_file():
        return Path(os.environ["MONGOD_PATH"])
    if CACHE.is_dir():
        for f in sorted(CACHE.iterdir()):
            if f.name.startswith("mongod") and VERSION in f.name and f.suffix not in (".md5", ".tmp", ".zip", ".tgz") and f.is_file():
                return f
    return None


def _progress(done, total):
    if total:
        print(f"\r[database] Downloading MongoDB {VERSION}: {done * 100 // total}% ({done // 1048576} of {total // 1048576} MB)", end="", flush=True)


def mongod_path(log=print):
    found = _already_here()
    if found:
        return str(found)

    url = _download_url()
    CACHE.mkdir(parents=True, exist_ok=True)
    target = CACHE / f"mongod-{platform.machine().lower()}-{sys.platform}-{VERSION}{'.exe' if sys.platform == 'win32' else ''}"
    log(f"Downloading MongoDB {VERSION} (only the first time, please wait)...")
    log(f"from {url}")
    with tempfile.TemporaryDirectory() as tmp:
        archive = Path(tmp) / url.rsplit("/", 1)[1]
        with urllib.request.urlopen(url, timeout=60) as response, open(archive, "wb") as out:
            total, done = int(response.headers.get("Content-Length") or 0), 0
            while chunk := response.read(1 << 20):
                out.write(chunk)
                done += len(chunk)
                _progress(done, total)
        print(flush=True)

        wanted = "bin/mongod.exe" if sys.platform == "win32" else "bin/mongod"
        partial = target.with_name(target.name + ".tmp")
        if archive.suffix == ".zip":
            with zipfile.ZipFile(archive) as z:
                member = next(m for m in z.namelist() if m.endswith(wanted))
                with z.open(member) as src, open(partial, "wb") as dst:
                    shutil.copyfileobj(src, dst)
        else:
            with tarfile.open(archive) as t:
                member = next(m for m in t.getmembers() if m.name.endswith(wanted))
                with t.extractfile(member) as src, open(partial, "wb") as dst:
                    shutil.copyfileobj(src, dst)
        partial.chmod(partial.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
        partial.replace(target)
    log(f"MongoDB saved to {target}")
    return str(target)
