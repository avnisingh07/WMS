# Warehouse Management System (WMS)

> **Full-stack production task dispatch and transport monitoring platform**  
> Built at **Bharat Forge (Kalyani Group)** · Robotics Division · Pune, India  
> Entirely designed and developed by **Avni Singh**

---

## Overview

WMS is a browser-based warehouse management dashboard for coordinating production transport tasks in a live manufacturing environment. Operators scan QR codes at pick/drop stations to create and dispatch transport tasks, which are sent to an external **Fleet Management System (FMS)** that assigns autonomous robots to execute them.

The system persists full task history in PostgreSQL, tracks task lifecycle events end-to-end, and provides a transport monitoring dashboard with robot statistics and trend snapshots.

---

## Features

- **QR-based task creation** — browser camera scans QR codes at pick and drop stations to generate transport tasks
- **FMS task dispatch** — tasks are dispatched to the FMS transport API which assigns an AMR robot for execution
- **Task lifecycle tracking** — full timeline per task: created → dispatched → accepted → in-progress → completed / cancelled
- **FMS health monitoring** — live health check against the FMS API with status visibility in the dashboard
- **Task cancellation** — cancel active FMS transport tasks directly from the dashboard
- **Production inventory** — paginated inventory table with production-level data
- **Transport monitoring dashboard** — overview of active/completed tasks, robot statistics, and trend snapshots
- **PostgreSQL persistence** — all tasks, lifecycle logs, transport events, and robot stats stored and queryable
- **Dark theme UI** — industrial-style responsive dashboard built with Tailwind + shadcn/ui

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    React Frontend (Vite)                     │
│                                                             │
│   /production          QR scan · task creation · dispatch   │
│   /production/inventory     Production inventory table      │
│   /production/monitoring    Transport monitoring dashboard  │
│                                                             │
│   Zustand · TanStack Query · jsQR · shadcn/ui · Tailwind    │
└──────────────────────────┬──────────────────────────────────┘
                           │ REST (Axios)
┌──────────────────────────▼──────────────────────────────────┐
│                  Express Backend (Node.js)                   │
│                                                             │
│  ┌─────────────────────┐    ┌──────────────────────────┐   │
│  │  Production Module  │    │   Transport Monitor      │   │
│  │  Task creation      │    │   Sync · Snapshots       │   │
│  │  FMS dispatch       │    │   Robot stats · Tasks    │   │
│  │  Timeline tracking  │    └──────────────────────────┘   │
│  └──────────┬──────────┘                                   │
│             │                                               │
│  ┌──────────▼──────────────────────────────────────────┐   │
│  │                  PostgreSQL (wms_db)                  │   │
│  │  wms_production_tasks   wms_action_logs              │   │
│  │  transport_tasks        transport_task_events        │   │
│  │  transport_snapshots    transport_robot_stats        │   │
│  └─────────────────────────────────────────────────────┘   │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP (REST)
┌──────────────────────────▼──────────────────────────────────┐
│              Fleet Management System (FMS)                   │
│         External AMR coordination and dispatch               │
│                                                             │
│   /api/v1/transport                                         │
│   /api/v1/transport/dashboard/overview                      │
│   /api/v1/transport/dashboard/tasks                         │
│   /api/v1/transport/dashboard/robots                        │
└─────────────────────────────────────────────────────────────┘
```

---

## How It Works

1. Operator opens the **Production** page and scans a QR code at a pick station using the browser camera
2. WMS creates a transport task record in PostgreSQL and dispatches it to the **FMS transport API**
3. FMS assigns an autonomous robot to execute the task and returns a task ID
4. WMS tracks the task status via FMS callbacks (`/api/production/response`, `/api/production/tasks/accepted`)
5. Task lifecycle events are logged at each stage — dispatched, accepted, in-progress, completed/cancelled
6. The **Transport Monitoring** dashboard pulls live task and robot data from FMS via periodic sync, stores snapshots, and displays trends

---

## Tech Stack

### Backend
| Category | Technology |
|---|---|
| Runtime | Node.js, TypeScript |
| Framework | Express 5 |
| Database | PostgreSQL (`pg`) |
| External Integration | FMS Transport API (HTTP) |
| Utilities | dotenv, cors, compression, nodemon, ts-node |

### Frontend
| Category | Technology |
|---|---|
| Framework | React 18 + TypeScript + Vite |
| Styling | Tailwind CSS + shadcn/ui + Radix UI |
| State | Zustand (persisted) |
| Data Fetching | TanStack React Query |
| QR Scanning | jsQR (browser camera) |
| Routing | React Router |
| Notifications | Sonner |
| Icons | Lucide React |
| Theme | next-themes (dark mode) |

---

## API Reference

All endpoints are under `/api/production`.

### Production Tasks

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/tasks` | Create a new production transport task |
| `POST` | `/tasks/execute` | Dispatch a task to FMS for robot assignment |
| `POST` | `/tasks/accepted` | FMS callback — mark task as accepted |
| `POST` | `/response` | FMS callback — update task status from FMS events |
| `GET` | `/inventory` | Get paginated production inventory |
| `GET` | `/health/fms` | FMS API health check |
| `GET` | `/tasks/:task_id/timeline` | Full lifecycle timeline for a task |

### Transport Monitoring

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/transport/monitoring` | Transport monitoring overview |
| `GET` | `/transport/tasks` | All synced transport tasks |
| `GET` | `/transport/tasks/:task_id` | Single transport task detail |
| `GET` | `/transport/statistics` | Aggregated transport statistics |
| `GET` | `/transport/snapshots` | Historical transport snapshots |
| `GET` | `/transport/snapshots/latest` | Most recent snapshot |
| `GET` | `/transport/robots` | All robot stats |
| `GET` | `/transport/robots/:robot_id` | Single robot stats |
| `POST` | `/transport/sync` | Manually trigger FMS data sync |

---

## Database

Tables are created automatically on backend startup. No manual migrations needed.

| Table | Description |
|---|---|
| `wms_production_tasks` | Production task records |
| `wms_action_logs` | Per-task lifecycle action logs |
| `transport_tasks` | Transport tasks synced from FMS |
| `transport_task_events` | Events per transport task |
| `transport_snapshots` | Periodic transport monitoring snapshots |
| `transport_robot_stats` | Per-robot statistics from FMS |

---

## Running Locally

### Prerequisites
- Node.js >= 18
- PostgreSQL running locally with a `wms_db` database and `wms_user`
- FMS instance running and accessible (or a mock URL)

### Backend
```bash
cd backend
cp .env.example .env    # fill in your values
npm install
npm run dev             # starts on http://localhost:8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev             # starts on http://localhost:8080
```

### Environment Variables

```env
# Backend (.env)
DB_PASSWORD=your_postgres_password
HOST=localhost
PORT=5432

FMS_API_URL=http://<fms-host>:<port>
FMS_TRANSPORT_URL=http://<fms-host>:<port>/api/v1/transport
FMS_API_KEY=optional_api_key
```

---

## FMS Integration

WMS integrates with the [Fleet Management System](https://github.com/avnisingh07/fleet-management-system) — a companion project that handles autonomous robot coordination on the factory floor.

The integration flow:
- WMS dispatches transport tasks to FMS via `POST /api/v1/transport`
- FMS assigns a robot, executes the task, and sends status updates back to WMS via callbacks
- WMS transport monitor periodically syncs FMS task and robot data for analytics and trend tracking

---

## Design Decisions

**Why QR-based task creation?**
The manufacturing floor uses physical QR codes at pick and drop stations. Browser-based scanning with `jsQR` removes the need for dedicated hardware scanners — any device with a camera (tablet, laptop at the station) can create tasks.

**Why PostgreSQL over MongoDB?**
Task data has a well-defined relational structure — tasks, events, logs, robot stats. PostgreSQL gives strong consistency guarantees and makes lifecycle queries (e.g. "all tasks dispatched but not yet accepted") straightforward with SQL.

**Why auto-initialize tables?**
Eliminates migration tooling overhead for a production-internal system. The backend ensures schema exists on startup, keeping deployment simple.

---

## Author

**Avni Singh** — Solo project, designed and built end-to-end
[linkedin.com/in/avnisingh07](https://linkedin.com/in/avnisingh07) · [avnisinghrana1@gmail.com](mailto:avnisinghrana1@gmail.com) · [github.com/avnisingh07](https://github.com/avnisingh07)

> Built during Software Engineering Internship at Bharat Forge (Kalyani Group), Pune · Jan 2026 – Present
