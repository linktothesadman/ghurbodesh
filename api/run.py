"""Starts GhurboDesh on a real MongoDB that keeps its data on disk.

    python run.py            start (fills the database with the demo data the first time only)
    python run.py --reset    wipe the database and load the demo data again

It uses the MongoDB in MONGO_URI (.env) when one is running there: a MongoDB installed on this computer or a
MongoDB Atlas connection string. Otherwise it starts its own MongoDB server, stored in api/.data/db, so
nothing has to be installed. Either way the data stays between restarts.
"""
import os
import signal
import socket
import subprocess
import sys
import threading
import time
import _thread

import config
import database
from database import HOTELS, db

DATA_DIR = config.API_DIR / ".data" / "db"


def log(message):
    print(f"[database] {message}", flush=True)


last_db_error = None


def reachable(uri):
    global last_db_error
    try:
        database.connect(uri, timeout_ms=15000 if uri.startswith("mongodb+srv") else 2500)  # Atlas takes longer to answer
        return True
    except Exception as err:
        last_db_error = err
        return False


def port_is_free(port):
    with socket.socket() as s:
        s.settimeout(1)
        if s.connect_ex(("127.0.0.1", port)) == 0:
            return False  # something answers there
    with socket.socket() as s:
        if sys.platform != "win32":
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)  # ignore connections that just closed
        try:
            s.bind(("127.0.0.1", port))
            return True
        except OSError:
            return False


def start_own_mongo():
    """Starts MongoDB with its data in api/.data/db. Returns (process, uri)."""
    from mongodb import mongod_path

    log("No MongoDB found at MONGO_URI, starting the built-in one (data in api/.data/db).")
    binary = mongod_path(log)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    port = 27017
    while not port_is_free(port):
        port += 1
    # MongoDB gets its own process group, so Ctrl+C reaches only this program, which then shuts MongoDB down cleanly
    separate = {"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if sys.platform == "win32" else {"start_new_session": True}
    process = subprocess.Popen([binary, "--dbpath", str(DATA_DIR), "--port", str(port), "--bind_ip", "127.0.0.1"],
                               stdout=subprocess.DEVNULL, **separate)
    uri = f"mongodb://127.0.0.1:{port}/ghurbodesh"
    threading.Thread(target=watch, args=(process,), daemon=True).start()
    for _ in range(60):
        if process.poll() is not None:
            raise RuntimeError("MongoDB stopped while starting. If another copy of the app is running, close it first.")
        if reachable(uri):
            return process, uri
        time.sleep(0.5)
    raise RuntimeError("MongoDB did not start. See the messages above.")


stopping = False


def watch(process):
    """Stops the app if MongoDB stops by itself."""
    code = process.wait()
    time.sleep(1)
    if not stopping:
        log(f"MongoDB stopped unexpectedly (code {code}). If another copy of the app is running, close it first.")
        _thread.interrupt_main()


def stop_mongo(process):
    """Asks MongoDB to shut down cleanly so its files are saved properly."""
    global stopping
    stopping = True
    if not process or process.poll() is not None:
        return
    try:
        database._client.admin.command("shutdown")
    except Exception:
        pass  # the connection drops while it shuts down
    try:
        process.wait(timeout=15)
    except subprocess.TimeoutExpired:
        process.kill()


def stop_signal(*_):
    raise KeyboardInterrupt()


def main():
    from waitress import create_server

    reset = "--reset" in sys.argv
    mongo = None
    uri = config.MONGO_URI
    signal.signal(signal.SIGTERM, stop_signal)
    try:
        if reachable(uri):
            log(f"Using the MongoDB at {uri.split('@')[-1] if '@' in uri else uri}")
        elif os.getenv("RENDER"):
            raise RuntimeError("Cannot reach the database. Set MONGO_URI to a MongoDB Atlas connection string in the "
                               "Render dashboard (Environment) and check that Atlas allows connections from 0.0.0.0/0. "
                               f"MongoDB said: {str(last_db_error).split(', Timeout:')[0][:300]}")
        else:
            mongo, uri = start_own_mongo()
            log(f"MongoDB running on {uri}")
        database.ensure_indexes()

        if reset or db[HOTELS].count_documents({}) == 0:
            log("Resetting: loading the demo data again..." if reset else "Empty database: loading the demo data...")
            from seed import seed
            seed()
        else:
            log("Keeping the existing data (to start over: run with --reset).")
        from app import app
        try:
            server = create_server(app, host=config.HOST, port=config.PORT, threads=8)
        except OSError:
            print(f"Port {config.PORT} is already in use: close the other program using it (or another copy of GhurboDesh) and start again.", flush=True)
            return 1
        print(f"GhurboDesh running on http://localhost:{config.PORT}", flush=True)
        # Fill in missing demo photos in the background, so the site answers straight away after a (re)start
        threading.Thread(target=fill_demo_images, daemon=True).start()
        server.run()
        return 0
    except KeyboardInterrupt:
        return 0
    except Exception as err:
        print(f"[database] {err}", flush=True)
        return 1
    finally:
        signal.signal(signal.SIGINT, signal.SIG_IGN)  # a second Ctrl+C must not cut the clean shutdown short
        stop_mongo(mongo)


def fill_demo_images():
    try:
        from demo_images import add_demo_images
        add_demo_images()  # never replaces photos a manager uploaded
    except Exception as err:  # a missing photo must never stop the site
        print(f"[photos] Could not fill in demo photos: {err}", flush=True)


if __name__ == "__main__":
    os.chdir(config.API_DIR)
    sys.exit(main())
