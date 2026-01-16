#  VisionHub – Warehouse Vision Management System

> A real-time warehouse vision system integrating computer vision, live camera streaming, and intelligent code detection with a modern monitoring dashboard.

<div align="center">

![Status](https://img.shields.io/badge/status-stable%20MVP-success)
![Python](https://img.shields.io/badge/python-3.10-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-latest-009688)
![React](https://img.shields.io/badge/React-TypeScript-61dafb)

</div>

---

##  Overview

VisionHub demonstrates production-grade architectural principles for vision subsystems used in industrial automation, robotics-assisted warehouses, and smart logistics platforms. The system provides real-time scanning capabilities with configurable business rules and comprehensive monitoring.

---

##  Key Features

### Backend Capabilities
- 🎥 Live camera capture and processing
- 🔍 Real-time QR and barcode detection
- 📊 Bounding box overlays on detected codes
- ⚙️ Configurable rule-based action handling
- 🌐 MJPEG video streaming over HTTP
- 🔌 WebSocket-based real-time event broadcasting
- 🛠️ RESTful APIs for system control
- 🏗️ Clean layered architecture

### Frontend Capabilities
- 📺 Live video feed display
- 🎮 Intuitive scanning controls (start, stop, reset)
- 📝 Real-time scan log with WebSocket updates
- ⏱️ Session uptime tracking
- 🔢 Unique code counting
- 🖥️ Industrial-style monitoring dashboard

---

##  System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                      UI Layer                           │
│          Dashboard • Video Stream • Controls            │
└─────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────┐
│                     API Layer                           │
│      REST Endpoints • WebSocket • MJPEG Streaming       │
└─────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────┐
│                    Logic Layer                          │
│       Scan Filtering • Rule Mapping • Actions           │
└─────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────┐
│                   Vision Layer                          │
│    Detection • Decoding • Frame Annotation              │
└─────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────┐
│                   Sensor Layer                          │
│              Camera Interface • Acquisition             │
└─────────────────────────────────────────────────────────┘
```

---

##  Technology Stack

### Backend
- **Python 3.10** – Core runtime
- **FastAPI** – High-performance web framework
- **OpenCV** – Computer vision processing
- **Pyzbar** – Barcode/QR decoding
- **Uvicorn** – ASGI server
- **WebSockets** – Real-time communication

### Frontend
- **React** with TypeScript
- **Vite** – Build tool
- **Tailwind CSS** – Styling
- **shadcn/ui** – Component library
- **WebSocket API** – Live updates

---

##  Repository Structure

```
WMS/
├── backend/
│   ├── src/
│   │   ├── api/
│   │   │   └── server.py
│   │   ├── vision/
│   │   │   ├── camera_handler.py
│   │   │   ├── barcode_reader.py
│   │   │   └── display_manager.py
│   │   └── core/
│   │       ├── script_handler.py
│   │       └── barcode_config.json
│   ├── requirements.txt
│   └── wms_venv/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── lib/
│   │   └── pages/
│   ├── package.json
│   ├── node_modules/
│   └── vite.config.ts
│
├── .gitignore
└── README.md
```

---

##  Quick Start

### Backend Setup

```bash
cd backend
python3 -m venv wms_venv
source wms_venv/bin/activate  # On Windows: wms_venv\Scripts\activate
pip install -r requirements.txt
uvicorn src.api.server:app --reload --host 0.0.0.0 --port 8000
```

**Backend URL:** http://localhost:8000

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

**Frontend URL:** http://localhost:8080

---

##  Runtime Functionality

- ✅ Live camera feed streamed to browser
- ✅ Continuous QR and barcode detection
- ✅ Real-time UI updates via WebSockets
- ✅ Session statistics tracking
- ✅ Visual overlays on detected items
- ✅ Rule-based action logging

---

##  Design Principles

| Principle | Implementation |
|-----------|----------------|
| **Stateless APIs** | RESTful endpoints for all control operations |
| **Event-Driven** | WebSocket architecture for low-latency updates |
| **Modular Pipeline** | Extensible vision components for easy upgrades |
| **Scalable Frontend** | Component-based design for additional modules |
| **Separation of Concerns** | Clear boundaries across architectural layers |

---

##  Future Extensions

- [ ] Persistent storage (PostgreSQL/MongoDB)
- [ ] Multi-camera support
- [ ] ROS 2 integration for robotic systems
- [ ] MQTT/Kafka event streaming
- [ ] Role-based access control (RBAC)
- [ ] Docker containerization
- [ ] Cloud deployment (AWS/Azure)
- [ ] Advanced analytics dashboard
- [ ] Mobile app companion

---

##  Intended Use

This project serves as:

- **Portfolio Demonstration** – Showcasing industrial computer vision expertise
- **Prototyping Platform** – WMS vision module development
- **Learning Resource** – Academic and professional skill development
- **Technical Reference** – Internal demos and architecture reviews

---

## 👤 Author

**Avni Singh**  
*AI/ML Intern – Robotics and Automation*

**Focus Areas:** Computer Vision • Robotics Systems • Industrial AI • Automation Software

---

## 📄 License

This project is provided for learning, experimentation, and demonstration purposes.

---

## 📊 Project Status

**Stable MVP** ✅

- Functional vision pipeline
- Real-time backend–frontend integration
- Live monitoring dashboard
- Production-ready architecture

---

<div align="center">


</div>
