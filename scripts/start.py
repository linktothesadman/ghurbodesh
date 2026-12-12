"""Starts GhurboDesh with one command:  python scripts/start.py   (or double-click run-demo.bat on Windows)

    1. checks Python and Node.js (Node.js only builds the React website),
    2. makes a Python environment in api/.venv and installs the API's packages when they are missing or changed,
    3. installs the website's packages when they are missing or changed,
    4. creates api/.env the first time (with a sign-in secret of its own),
    5. builds the website,
    6. starts the API on a real MongoDB that keeps its data (see api/run.py), serving the website with it on
       one address, http://localhost:5000, then opens the browser.

Ctrl+C stops everything. Data is kept between starts; add --reset to load the demo data again.
"""
import hashlib
import os
import re
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import time
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
API = ROOT / "api"
WEB = ROOT / "web"
VENV = API / ".venv"
WINDOWS = sys.platform == "win32"
VENV_PYTHON = VENV / ("Scripts/python.exe" if WINDOWS else "bin/python")
PORT = 5000  # always the same address, whatever PORT an older api/.env has


def say(message):
    print(f"[start] {message}", flush=True)


def fail(message):
    print(f"\n[start] {message}\n", flush=True)
    sys.exit(1)


def sha1(*paths, extra=""):
    h = hashlib.sha1(extra.encode())
    for p in paths:
        h.update(p.read_bytes())
    return h.hexdigest()


# 1. Python and Node.js
def check_versions():
    if sys.version_info < (3, 10):
        fail(f"Python {sys.version.split()[0]} is too old. Install Python 3.10 or newer from https://www.python.org/downloads/ and run this again.")
    node = shutil.which("node")
    if not node:
        fail("Node.js is not installed (it builds the website). Install the LTS version from https://nodejs.org and run this again.")
    version = subprocess.run([node, "--version"], capture_output=True, text=True).stdout.strip().lstrip("v")
    major, minor = (int(x) for x in version.split(".")[:2])
    if major < 20 or (major == 20 and minor < 19) or major == 21:
        fail(f"Node.js {version} is too old. Install the LTS version from https://nodejs.org (22 or newer), then run this again.")


# 2. The API's Python packages, in their own environment (api/.venv)
def ensure_python_packages():
    old_node_packages = API / "node_modules"
    if old_node_packages.is_dir() and not (API / "package.json").exists():
        say("Removing the old Node.js packages of the API (the API is Python now)...")
        shutil.rmtree(old_node_packages, ignore_errors=True)

    works = VENV_PYTHON.exists() and subprocess.run([str(VENV_PYTHON), "-c", "import sys"], capture_output=True).returncode == 0
    if not works:
        if VENV.exists():
            shutil.rmtree(VENV, ignore_errors=True)
        say("Creating the Python environment for the API (api/.venv)...")
        made = subprocess.run([sys.executable, "-m", "venv", str(VENV)])
        if made.returncode != 0:
            hint = " On Ubuntu/Debian install it with: sudo apt install python3-venv" if sys.platform.startswith("linux") else ""
            fail("Could not create the Python environment." + hint)

    requirements = API / "requirements.txt"
    stamp = VENV / ".ghurbodesh-installed"
    wanted = sha1(requirements, extra=sys.version)
    if stamp.exists() and stamp.read_text() == wanted:
        return
    say("Installing the API's Python packages (first run or after an update)...")
    pip = [str(VENV_PYTHON), "-m", "pip", "install", "--disable-pip-version-check", "-q", "-r", str(requirements)]
    if subprocess.run(pip).returncode != 0:
        fail("Could not install the API's Python packages. Check your internet connection and run this again.")
    stamp.write_text(wanted)


# 3. The website's packages: reinstalled when package-lock.json changed (e.g. after git pull).
# "npm ci" installs exactly what the lock file says and never edits it, so git pull keeps working.
def ensure_web_packages():
    npm = shutil.which("npm")
    if not npm:
        fail("npm was not found. Reinstall Node.js from https://nodejs.org and run this again.")
    stamp = WEB / "node_modules" / ".ghurbodesh-installed"
    wanted = sha1(WEB / "package-lock.json")
    if stamp.exists() and stamp.read_text() == wanted:
        return
    say("Installing the website's packages (first run or after an update, this can take a few minutes)...")
    if subprocess.run([npm, "ci", "--no-audit", "--no-fund"], cwd=WEB).returncode != 0:
        say('"npm ci" failed, trying "npm install"...')
        if subprocess.run([npm, "install", "--no-audit", "--no-fund"], cwd=WEB).returncode != 0:
            fail("Could not install the website's packages. Check your internet connection and run this again.")
    stamp.write_text(wanted)


# 4. api/.env: copied from .env.example the first time, with a random JWT_SECRET so sign-ins survive restarts
def ensure_env():
    env_file = API / ".env"
    if not env_file.exists():
        shutil.copyfile(API / ".env.example", env_file)
        say("Created api/.env from api/.env.example.")
    text = env_file.read_text()
    if not re.search(r"^[ \t]*JWT_SECRET[ \t]*=[ \t]*\S+", text, re.M):
        line = f"JWT_SECRET={secrets.token_hex(32)}"
        if re.search(r"^[ \t]*JWT_SECRET[ \t]*=.*$", text, re.M):
            text = re.sub(r"^[ \t]*JWT_SECRET[ \t]*=.*$", line, text, count=1, flags=re.M)
        else:
            text = text.rstrip() + "\n" + line + "\n"
        env_file.write_text(text)
        say("Saved a sign-in secret (JWT_SECRET) in api/.env.")


# 5. The website (the API serves the built files)
def build_website():
    say("Building the website...")
    vite = WEB / "node_modules" / "vite" / "bin" / "vite.js"
    if subprocess.run([shutil.which("node"), str(vite), "build", "--logLevel", "warn"], cwd=WEB).returncode != 0:
        fail("The website did not build. Read the messages above for the reason.")


def port_in_use(port):
    with socket.socket() as s:
        s.settimeout(1)
        if s.connect_ex(("127.0.0.1", port)) == 0:
            return True
    with socket.socket() as s:
        if not WINDOWS:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)  # ignore connections that just closed
        try:
            s.bind(("127.0.0.1", port))
        except OSError:
            return True
    return False


def api_is_up(port):
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api", timeout=2):
            return True
    except Exception:
        return False


def stop(process):
    """Lets the API and MongoDB shut down cleanly (MongoDB saves its files), then makes sure they are gone."""
    try:
        process.wait(timeout=3)  # Ctrl+C in this window already reached the API and the database
        return
    except subprocess.TimeoutExpired:
        pass
    if not WINDOWS:
        process.send_signal(signal.SIGINT)
    try:
        process.wait(timeout=15)
    except subprocess.TimeoutExpired:
        if WINDOWS:
            subprocess.run(["taskkill", "/pid", str(process.pid), "/T", "/F"], capture_output=True)
        else:
            process.kill()


def main():
    print("\n  GhurboDesh\n  ----------\n", flush=True)
    check_versions()
    ensure_python_packages()
    ensure_web_packages()
    ensure_env()
    build_website()
    if port_in_use(PORT):
        fail(f"Port {PORT} is already in use. Close the other GhurboDesh window (or the program using port {PORT}) and run this again.")

    # 6. API + database
    say("Starting the database and the API...")
    reset = ["--reset"] if "--reset" in sys.argv else []
    env = {**os.environ, "PORT": str(PORT), "PYTHONUNBUFFERED": "1"}
    api = subprocess.Popen([str(VENV_PYTHON), "run.py", *reset], cwd=API, env=env)
    try:
        deadline = time.time() + 10 * 60  # the first start may download MongoDB
        while not api_is_up(PORT):
            if api.poll() is not None:
                fail(f"The API stopped (exit code {api.returncode}). Read the messages above for the reason.")
            if time.time() > deadline:
                stop(api)
                fail("The API did not start within 10 minutes. Read the messages above for the reason.")
            time.sleep(1)

        url = f"http://localhost:{PORT}"
        print(f"""
  ==========================================================
   GhurboDesh is running at  {url}

   Demo guide:  {url}/demo
   API:         {url}/api
   Sign in:     pick a demo account on the login page
                (all use the password demo1234)

   Your data is saved and kept for next time.
   Keep this window open. Press Ctrl+C here to stop.
  ==========================================================
""", flush=True)
        webbrowser.open(f"{url}/demo")
        while api.poll() is None:  # (a loop, so Ctrl+C is noticed on Windows too)
            time.sleep(0.5)
        code = api.returncode
        if code not in (0, None):
            fail(f"The API stopped (exit code {code}). Read the messages above for the reason.")
    except KeyboardInterrupt:
        say("Stopping...")
        stop(api)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print(flush=True)
        say("Stopped.")
