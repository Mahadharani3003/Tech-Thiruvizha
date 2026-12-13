# TECH THIRUVIZHA 1.0

**Student Research Council (SRC) · Dr. Mahalingam College of Engineering and Technology**

> *"Every Achievement Counts. Every Effort Matters."*

TECH THIRUVIZHA 1.0 is an institutional achievement tracking, verification, scoring, leaderboard, and recognition platform built with **React.js + Tailwind CSS** on the frontend and **Django + Django REST Framework** on the backend.

---

## Project Structure

```text
TT1.0/
├── DrMCET_Synthetic_Student_Dataset.csv   # Institutional student dataset (1,980 students)
├── srclogo.png                            # SRC Logo
├── tt 1.0.png                             # Tech Thiruvizha 1.0 Logo
├── backend/                               # Django + DRF REST API
│   ├── config/                            # Settings, URLs, WSGI/ASGI (SQLite & PostgreSQL ready)
│   ├── accounts/                          # Custom User (STUDENT/ADMIN), profiles, JWT auth, bulk import, seed cmd
│   ├── semesters/                         # Semester config & administrative platform settings
│   ├── scoring/                           # Event categories, versioned PointsRule, Points Engine service
│   ├── achievements/                      # Submissions, EXIF GPS check, duplicate detection, verification, leaderboards
│   ├── guidelines/                        # Admin-managed official submission guidelines
│   ├── reports/                           # Analytics API + Excel (.xlsx) & PDF (.pdf) report exports
│   ├── .env.example                       # Environment variable template
│   └── requirements.txt
└── frontend/                              # React + Vite + Tailwind CSS SPA
    ├── public/assets/                     # Static logos
    ├── src/api/                           # Axios client with automatic JWT refresh
    ├── src/context/                       # AuthContext & ToastContext
    ├── src/components/                    # Reusable Navbar, Modal, StatusBadge, LeaderboardCard, ProtectedRoute
    └── src/pages/                         # Student Portal, Admin Portal, and Auth screens
```

---

## Running Locally

### 1. Backend Setup (Django + SQLite)

```powershell
cd backend
# Create virtual environment and install packages (or use existing .venv)
uv venv --python 3.12
uv pip install -r requirements.txt

# Configure environment variables
Copy-Item .env.example .env

# Run migrations and seed initial data (admin, semester, scoring rules, guidelines, 1,980 students)
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_initial_data

# Start backend development server
.\.venv\Scripts\python.exe manage.py runserver
```

Backend runs at `http://127.0.0.1:8000/`.

### 2. Frontend Setup (React + Vite)

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Frontend runs at `http://localhost:5173/`.

---

## Default Seeded Accounts (Development)

- **Student Login** (`/login`):
  - Username: Any Roll Number from `DrMCET_Synthetic_Student_Dataset.csv` (e.g., `727624BIT001`)
  - Default Password: `Src@12345` (forced password change on first login)
- **Admin Login** (`/admin/login`):
  - Configured via `SEED_ADMIN_USERNAME` and `SEED_ADMIN_PASSWORD` in `backend/.env` (see `backend/.env.example`).
  - Admin credentials are never exposed in frontend code.

---

## Running Automated Tests

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py test
```

---

## Migrating to PostgreSQL & Production Deployment

1. Set the following environment variables in `backend/.env` (or cloud provider environment settings):
   ```env
   DJANGO_DEBUG=False
   DJANGO_SECRET_KEY=<strong-random-64-char-secret>
   DJANGO_ALLOWED_HOSTS=your-domain.edu,api.your-domain.edu
   DB_ENGINE=postgresql
   DB_NAME=tech_thiruvizha
   DB_USER=postgres
   DB_PASSWORD=<strong-db-password>
   DB_HOST=<postgres-host>
   DB_PORT=5432
   CORS_ALLOWED_ORIGINS=https://your-frontend-domain.edu
   ```
2. Install `gunicorn` (or `uvicorn`) in production and run:
   ```bash
   python manage.py migrate
   python manage.py collectstatic --noinput
   python manage.py seed_initial_data
   gunicorn config.wsgi:application --bind 0.0.0.0:8000
   ```
3. Build the React frontend for production:
   ```bash
   cd frontend
   VITE_API_BASE_URL=https://api.your-domain.edu/api npm run build
   ```
   Serve `frontend/dist/` via Nginx, Vercel, or Netlify, and configure persistent media storage for `/media/` uploads.
