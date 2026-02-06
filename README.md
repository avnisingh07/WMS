VisionHub – Warehouse Vision Management System (WMS)

VisionHub is a real-time warehouse vision system that integrates computer vision, live camera streaming, barcode/QR detection, and a modern web dashboard.

The system simulates an industry-grade vision layer used in warehouse automation and robotic fleet management systems.

🚀 Features
Backend (FastAPI + OpenCV)

Live camera feed via MJPEG streaming

Real-time QR code & barcode detection

Visual overlay on detected codes

Task/action triggering logic

WebSocket-based live scan updates

REST APIs for system control

Clean modular architecture (sensor, vision, logic layers)

Frontend (React + Vite + Tailwind)

Live camera feed visualization

Start / Stop / Reset scanning controls

Real-time scan log updates (WebSocket)

Session uptime tracking

Unique code counting

Industrial-style dashboard UI

🧠 System Architecture
Camera
  ↓
OpenCV Frame Capture
  ↓
Barcode / QR Detection
  ↓
Business Logic (Script Handler)
  ↓
┌───────────────┬────────────────┐
│ MJPEG Stream  │ WebSocket Push │
│ (Video Feed)  │ (Scan Events)  │
└───────────────┴────────────────┘
          ↓
      React Dashboard

🛠 Tech Stack
Backend

Python 3.10

FastAPI

OpenCV

Pyzbar

WebSockets

Uvicorn

Frontend

React (TypeScript)

Vite

Tailwind CSS

shadcn/ui

WebSocket API

Lucide Icons

⚙️ How to Run Locally
Backend
cd backend
python3 -m venv wms_venv
source wms_venv/bin/activate
pip install -r requirements.txt
uvicorn src.api.server:app --reload --host 0.0.0.0 --port 8000

Frontend
cd frontend
npm install
npm run dev


Frontend runs on:
👉 http://localhost:8080

Backend runs on:
👉 http://localhost:8000

📸 Live Capabilities

System camera feed

Live QR / barcode decoding

Instant UI updates via WebSocket

Real-time warehouse-style monitoring

🔮 Future Improvements

Database integration (PostgreSQL / MongoDB)

Multi-camera support

ROS / Robot integration

MQTT event streaming

User authentication & roles

Cloud deployment (Docker + AWS/Azure)

👤 Author

Avni Singh
AI/ML Intern – Robotics & Automation
Focus areas: Computer Vision, Robotics, Industrial AI Systems