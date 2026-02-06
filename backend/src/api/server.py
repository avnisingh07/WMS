"""
FastAPI server for WMS Vision System

Features:
- Live camera feed (MJPEG)
- Start / Stop scanning
- Runtime statistics
- WebSocket live updates (QR / Barcode events)
- Manual task dispatch to FMS
"""

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import cv2
import time
import json
import asyncio
import threading
import logging
import requests
# ------------------------------------------------------
# Imports from WMS modules
# ------------------------------------------------------
from src.vision.camera_handler import CameraHandler
from src.vision.barcode_reader import BarcodeReader
from src.core.script_handler import ScriptHandler
from src.integrations.fms_client import send_task_to_fms

# ------------------------------------------------------
# App initialization
# ------------------------------------------------------
app = FastAPI(title="WMS Vision Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8080",
        "http://localhost:8081",
        "http://127.0.0.1:8080",
        "http://127.0.0.1:8081",],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ------------------------------------------------------
# Models
# ------------------------------------------------------
class WMSTask(BaseModel):
    task_id: str
    action: str
    target: str
    priority: int

# ------------------------------------------------------
# Global async event loop (WebSocket broadcasting)
# ------------------------------------------------------
event_loop = asyncio.new_event_loop()

def start_event_loop(loop: asyncio.AbstractEventLoop):
    asyncio.set_event_loop(loop)
    loop.run_forever()

threading.Thread(
    target=start_event_loop,
    args=(event_loop,),
    daemon=True
).start()

# ------------------------------------------------------
# System state
# ------------------------------------------------------
scanner_running = False
start_time = None

# ------------------------------------------------------
# Initialize core components
# ------------------------------------------------------
camera = CameraHandler(camera_index=0)
camera.open()

barcode_reader = BarcodeReader()
script_handler = ScriptHandler(cooldown_seconds=3)

# ------------------------------------------------------
# WebSocket connection management
# ------------------------------------------------------
active_connections: list[WebSocket] = []

async def broadcast(event: dict):
    disconnected = []
    for ws in active_connections:
        try:
            await ws.send_text(json.dumps(event))
        except Exception:
            disconnected.append(ws)

    for ws in disconnected:
        active_connections.remove(ws)

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    active_connections.append(websocket)
    try:
        while True:
            await websocket.receive_text()  # keep alive
    except WebSocketDisconnect:
        active_connections.remove(websocket)

# ------------------------------------------------------
# REST APIs
# ------------------------------------------------------
@app.post("/start")
def start_scanner():
    global scanner_running, start_time
    scanner_running = True
    start_time = time.time()
    logging.info("Scanner started")
    return {"status": "started"}

@app.post("/stop")
def stop_scanner():
    global scanner_running
    scanner_running = False
    logging.info("Scanner stopped")
    return {"status": "stopped"}

@app.get("/stats")
def get_stats():
    uptime = 0 if not start_time else round(time.time() - start_time, 1)
    return {
        "running": scanner_running,
        "uptime_sec": uptime,
        "total_scans": script_handler.total_scans,
        "unique_barcodes": len(script_handler.unique_barcodes),
        "actions_triggered": script_handler.actions_triggered,
    }

@app.get("/fms/health")
def fms_health():
    try:
        response = requests.get(
            "http://localhost:8056/api/v1/health",
            timeout=1
        )

        if response.status_code == 200:
            data = response.json()
            if data.get("status") == "OK":
                return {
                    "status": "online",
                    "services": data.get("services", {}),
                    "uptime": data.get("uptime"),
                }

        # If response is not healthy
        raise HTTPException(status_code=503, detail="FMS unhealthy")

    except Exception as e:
        logging.error(f"FMS health check failed: {e}")
        raise HTTPException(status_code=503, detail="FMS unreachable")

@app.post("/send_action")
def send_action(task: WMSTask):
    logging.info(f"Send Action requested from UI: {task.dict()}")

    response = send_task_to_fms(task.dict())

    logging.info(f"FMS response: {response}")

    return {
        "status": "sent",
        "payload": task.dict(),
        "fms_response": response
    }


# ------------------------------------------------------
# MJPEG video stream (DISPLAY ONLY)
# ------------------------------------------------------
def frame_generator():
    while True:
        frame = camera.read_frame()
        if frame is None:
            time.sleep(0.05)
            continue

        success, jpeg = cv2.imencode(".jpg", frame)
        if not success:
            continue

        yield (
            b"--frame\r\n"
            b"Content-Type: image/jpeg\r\n\r\n"
            + jpeg.tobytes()
            + b"\r\n"
        )

@app.get("/video_feed")
def video_feed():
    return StreamingResponse(
        frame_generator(),
        media_type="multipart/x-mixed-replace; boundary=frame",
    )

# ------------------------------------------------------
# SCANNING WORKER (SINGLE SOURCE OF TRUTH)
# ------------------------------------------------------
def scanning_worker():
    global scanner_running

    logging.info("Scanning worker started")

    while True:
        if not scanner_running:
            time.sleep(0.1)
            continue

        frame = camera.read_frame()
        if frame is None:
            continue

        results = barcode_reader.detect_barcodes(frame)

        for barcode in results:
            result = script_handler.process_barcode(barcode)

            if result.get("processed"):
                logging.info(f"SCAN DETECTED: {barcode['data']}")

                event = {
                    "event": "scan",
                    "data": {
                        "type": barcode["type"],
                        "data": barcode["data"],
                        "action": result["action"],
                        "timestamp": time.time(),
                    },
                }

                asyncio.run_coroutine_threadsafe(
                    broadcast(event),
                    event_loop
                )

# Start scanning worker ONCE
threading.Thread(target=scanning_worker, daemon=True).start()

# ------------------------------------------------------
# Health & shutdown
# ------------------------------------------------------
@app.get("/health")
def health():
    return {"status": "ok"}

@app.on_event("shutdown")
def shutdown():
    camera.release()
    event_loop.stop()
    logging.info("Camera released, event loop stopped")
