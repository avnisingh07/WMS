"""
FastAPI server for WMS Vision System

- Live camera feed (MJPEG)
- Start / Stop scanning
- Runtime statistics
- WebSocket live updates (QR / Barcode events)
"""

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
import cv2
import time
import json
import asyncio
import threading

# --- Import existing modules ---
from src.vision.camera_handler import CameraHandler
from src.vision.barcode_reader import BarcodeReader
from src.core.script_handler import ScriptHandler

# ------------------------------------------------------
# App initialization
# ------------------------------------------------------
app = FastAPI(title="WMS Vision Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8080", "http://127.0.0.1:8080"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ------------------------------------------------------
# Global async loop (IMPORTANT)
# ------------------------------------------------------
event_loop = asyncio.new_event_loop()
asyncio.set_event_loop(event_loop)

def start_event_loop(loop):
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
# Initialize components
# ------------------------------------------------------
camera = CameraHandler(camera_index=0)
camera.open()

barcode_reader = BarcodeReader()
script_handler = ScriptHandler(cooldown_seconds=3)

# ------------------------------------------------------
# WebSocket management
# ------------------------------------------------------
active_connections: list[WebSocket] = []

async def broadcast(event: dict):
    dead = []
    for ws in active_connections:
        try:
            await ws.send_text(json.dumps(event))
        except Exception:
            dead.append(ws)

    for ws in dead:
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
# REST API
# ------------------------------------------------------
@app.post("/start")
def start_scanner():
    global scanner_running, start_time
    scanner_running = True
    start_time = time.time()
    return {"status": "started"}

@app.post("/stop")
def stop_scanner():
    global scanner_running
    scanner_running = False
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

# ------------------------------------------------------
# MJPEG Video Stream
# ------------------------------------------------------
def frame_generator():
    while True:
        frame = camera.read_frame()
        if frame is None:
            time.sleep(0.05)
            continue

        if scanner_running:
            results = barcode_reader.detect_barcodes(frame)

            for barcode in results:
                result = script_handler.process_barcode(barcode)
                frame = barcode_reader.draw_barcode_box(frame, barcode)

                if result.get("processed"):
                    event = {
                        "event": "scan",
                        "data": {
                            "type": barcode["type"],
                            "data": barcode["data"],
                            "action": result["action"],
                            "timestamp": time.time(),
                        }
                    }

                    asyncio.run_coroutine_threadsafe(
                        broadcast(event),
                        event_loop
                    )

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
# Health + shutdown
# ------------------------------------------------------
@app.get("/health")
def health():
    return {"status": "ok"}

@app.on_event("shutdown")
def shutdown():
    camera.release()
    event_loop.stop()
    print("Camera released, event loop stopped")
