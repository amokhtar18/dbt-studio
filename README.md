# dbt Studio

**A modern no-code GUI for managing dbt Core projects**

dbt Studio provides an intuitive visual interface for building, running, and managing your dbt (data build tool) projects without writing complex CLI commands. Whether you're a data analyst getting started with dbt or a seasoned engineer looking for a faster workflow, dbt Studio streamlines your development experience.

![dbt Studio](https://via.placeholder.com/800x400?text=dbt+Studio+Screenshot)

---

## Features

dbt Studio includes 14 fully integrated modules:

| Module | Description |
|--------|-------------|
| **Project Manager** | Create, import, and manage multiple dbt projects |
| **Model Editor** | Visual SQL model editor with Monaco-powered code editing |
| **DAG Visualizer** | Interactive lineage graph powered by Cytoscape.js |
| **Run & Build** | Execute dbt commands (run, build, test, seed) with real-time output |
| **Schema Manager** | Visual YAML schema/property file editor |
| **Source Manager** | Configure and manage dbt sources |
| **Test Builder** | Create and manage data tests (generic & singular) |
| **Documentation** | Generate and browse dbt docs |
| **Scheduler** | Schedule recurring dbt jobs with APScheduler |
| **Git Integration** | Commit, push, pull, and branch management via GitPython |
| **Connection Manager** | Configure database connections with encrypted credentials |
| **Environment Manager** | Manage dbt profiles and target environments |
| **Package Manager** | Install and manage dbt packages (packages.yml) |
| **Audit Log** | Track all actions and changes across the platform |

---

## Architecture

```
┌──────────────────────────────────────────────────┐
│                   Browser (React)                  │
│  React 18 · MUI · Monaco Editor · Cytoscape.js   │
└────────────────────────┬─────────────────────────┘
                         │ HTTP / WebSocket
┌────────────────────────┴─────────────────────────┐
│                Flask Backend (Python)              │
│  Flask · SQLAlchemy · Flask-SocketIO · Eventlet   │
├───────────────────────────────────────────────────┤
│   dbt Core CLI  │  SQLite/Postgres  │  Redis      │
└───────────────────────────────────────────────────┘
```

- **Frontend**: React 18 + TypeScript, Vite bundler, Material UI, Monaco Editor, Cytoscape.js
- **Backend**: Flask 3.x, Flask-SocketIO for real-time updates, SQLAlchemy ORM
- **Execution**: dbt Core invoked via subprocess with streaming output

---

## Screenshots

> Screenshots will be added here as the UI stabilizes.

| View | Screenshot |
|------|-----------|
| Dashboard | ![Dashboard](https://via.placeholder.com/400x250?text=Dashboard) |
| Model Editor | ![Editor](https://via.placeholder.com/400x250?text=Model+Editor) |
| DAG Visualizer | ![DAG](https://via.placeholder.com/400x250?text=DAG+View) |
| Run Output | ![Run](https://via.placeholder.com/400x250?text=Run+Output) |

---

## Quick Start

### Using Docker Compose (recommended)

```bash
git clone https://github.com/amokhtar18/dbt-studio.git
cd dbt-studio
cp .env.example .env
docker compose up --build
```

Open [http://localhost:5000](http://localhost:5000) in your browser.

### Manual Setup

#### Prerequisites

- Python 3.10+
- Node.js 20+
- npm 9+

#### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
flask --app app run --debug --port 5000
```

#### Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend dev server starts at [http://localhost:3000](http://localhost:3000) and proxies API requests to the backend.

---

## Development

### Using the Makefile

```bash
make install   # Install all dependencies (backend + frontend)
make dev       # Start both backend and frontend for development
make lint      # Run ruff linter on backend
make test      # Run pytest
make build     # Build frontend for production
make clean     # Remove build artifacts
```

### Project Structure

```
dbt-studio/
├── backend/
│   ├── app/              # Flask application package
│   ├── pyproject.toml    # Python project config & dependencies
│   ├── run.py            # Development entry point
│   └── wsgi.py           # Production WSGI entry point
├── frontend/
│   ├── src/              # React source code
│   ├── public/           # Static assets
│   ├── package.json      # Node.js dependencies
│   └── vite.config.ts    # Vite configuration
├── docker-compose.yml    # Production Docker setup
├── docker-compose.dev.yml # Development Docker setup
├── Dockerfile            # Multi-stage production build
├── Makefile              # Developer convenience commands
└── .github/workflows/    # CI/CD pipelines
```

---

## API Documentation

The backend exposes a RESTful API with WebSocket support:

### REST Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/projects` | List all projects |
| POST | `/api/projects` | Create/import a project |
| GET | `/api/projects/<id>/models` | List models in a project |
| POST | `/api/projects/<id>/run` | Execute a dbt command |
| GET | `/api/projects/<id>/dag` | Get project DAG data |
| GET | `/api/projects/<id>/sources` | List configured sources |
| POST | `/api/projects/<id>/tests` | Create a new test |
| GET | `/api/projects/<id>/docs` | Generate documentation |
| GET | `/api/connections` | List database connections |
| POST | `/api/connections` | Create a connection |
| GET | `/api/schedules` | List scheduled jobs |
| POST | `/api/schedules` | Create a schedule |
| GET | `/api/audit-log` | Query audit log entries |

### WebSocket Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `dbt_output` | Server → Client | Real-time dbt command output |
| `run_complete` | Server → Client | dbt run completion notification |
| `file_changed` | Server → Client | File system change detected |
| `schedule_triggered` | Server → Client | Scheduled job started |

---

## Tech Stack

### Backend
- **Python 3.10+** — Language runtime
- **Flask 3.x** — Web framework
- **Flask-SocketIO** — WebSocket support (eventlet async mode)
- **SQLAlchemy 2.x** — ORM & database toolkit
- **Alembic** — Database migrations
- **APScheduler** — Job scheduling
- **GitPython** — Git operations
- **dbt-core** — dbt execution engine
- **Gunicorn** — Production WSGI server

### Frontend
- **React 18** — UI library
- **TypeScript 5** — Type safety
- **Vite 5** — Build tool & dev server
- **Material UI 5** — Component library
- **Monaco Editor** — Code editing (VS Code engine)
- **Cytoscape.js** — Graph visualization
- **TanStack Query** — Server state management
- **Zustand** — Client state management
- **Socket.IO Client** — Real-time communication
- **Axios** — HTTP client

### Infrastructure
- **Docker** — Containerization
- **Redis** — Caching & message broker
- **SQLite / PostgreSQL** — Data persistence
- **GitHub Actions** — CI/CD

---

## Contributing

Contributions are welcome! Please follow these steps:

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feature/my-feature`
3. **Commit** your changes: `git commit -m "Add my feature"`
4. **Push** to the branch: `git push origin feature/my-feature`
5. **Open** a Pull Request

### Guidelines

- Follow existing code style (enforced by ruff for Python, ESLint for TypeScript)
- Write tests for new backend functionality
- Update documentation for API changes
- Keep commits focused and atomic
- Use conventional commit messages when possible

### Development Requirements

- Python 3.10+ with pip
- Node.js 20+ with npm
- Docker (optional, for containerized development)
- Git

---

## License

This project is licensed under the **Apache License 2.0** — see the [LICENSE](LICENSE) file for details.

```
Copyright 2024 dbt Studio Contributors

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```
