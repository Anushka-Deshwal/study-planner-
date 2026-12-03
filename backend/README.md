# Study Planner API

A FastAPI backend for account registration, subjects and topics, recurring availability, weekly schedule generation, and task progress.

## Setup

Use Python 3.10 or later. Install the pinned dependencies into a virtual environment:

```powershell
py -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Create a local `.env` file in this directory with the database credentials and an authentication secret. Do not commit `.env`:

```text
DB_HOST=localhost
DB_PORT=3306
DB_NAME=study_planner
DB_USER=your_database_user
DB_PASSWORD=your_database_password
AUTH_SECRET_KEY=your_generated_secret
```

Generate a secret without installing any additional software:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Create a MySQL database named `study_planner` (or set `DB_NAME` to an existing database). Create the tables once with:

```powershell
python -c "from database import Base, engine; import models; Base.metadata.create_all(bind=engine)"
```

Start the API from this directory:

```powershell
python -m uvicorn main:app --reload
```

Interactive API documentation is available at `http://127.0.0.1:8000/docs`. The browser frontend is served separately at `http://127.0.0.1:5500`; the API allows only `http://127.0.0.1:5500` and `http://localhost:5500` by default. Set `FRONTEND_ORIGINS` to a comma-separated list of exact frontend origins for other environments. No wildcard origins or cross-origin cookies are enabled.

For local tests, `DATABASE_URL=sqlite:///./study_planner_test.db` can be used instead of the MySQL settings. Do not use SQLite as a substitute for production database backups or access controls.

## API flow

1. `POST /users/register`, then `POST /users/login` with JSON `{"email":"...","password":"..."}`.
2. Send the returned `access_token` as `Authorization: Bearer <token>` on every private route.
3. Create subjects at `/subjects/`, then add topics at `/subjects/{subject_id}/topics`.
4. Set one or more non-overlapping weekly availability windows with `PUT /planner/availability`.
5. Generate a Monday-starting week with `POST /planner/generate`, for example `{"week_start":"2026-12-07"}`.
6. View schedules and tasks through `/planner/schedules` and `/tasks/`; update task progress with `PATCH /tasks/{task_id}` and `{"status":"completed"}`.
7. Create standalone checklist tasks through `POST /quick-tasks/`; list them at `GET /quick-tasks/`, update their status at `PATCH /quick-tasks/{task_id}`, and delete them at `DELETE /quick-tasks/{task_id}`.

Users can access only their own records. Passwords are stored as salted PBKDF2 hashes; bearer tokens are signed and expire after 24 hours. Schedule generation is deterministic and uses no external AI service.

For production, serve the frontend and API behind HTTPS, configure the exact frontend origin in `FRONTEND_ORIGINS`, keep `.env` private, rotate the signing secret when needed, and apply request-rate limits to registration and login at the hosting proxy. The development servers are not intended to be exposed directly to the internet.

## Deploy both frontend and API on Railway

The project-root `Dockerfile` serves the static frontend and FastAPI app from one Railway service. In production the frontend calls the API on the same origin. The container starts with a non-root user, initializes missing tables with SQLAlchemy `create_all`, listens on Railway's injected `PORT`, and provides `/health` for the database-aware health check.

1. Push this project to a GitHub repository from your own account, then create a Railway project and deploy that repository as a service. Railway will detect the root `Dockerfile`.
2. Add a Railway MySQL database service. Keep it private; the web service uses Railway's internal database host.
3. In the web service Variables, map these values to the MySQL service (replace `MySQL` with the exact database service name if you named it differently):

   ```text
   DB_HOST=${{MySQL.MYSQLHOST}}
   DB_PORT=${{MySQL.MYSQLPORT}}
   DB_NAME=${{MySQL.MYSQLDATABASE}}
   DB_USER=${{MySQL.MYSQLUSER}}
   DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
   ```

4. Create `AUTH_SECRET_KEY` as a Railway service variable. Generate a value locally with `python -c "import secrets; print(secrets.token_urlsafe(48))"` and paste it into Railway's variable UI. Never commit the value or add it to the Docker build.
5. Set the service health check path to `/health`, deploy, then use Railway's **Generate Domain** action. The resulting HTTPS domain serves the app; `/docs` serves the API documentation.

Railway's MySQL and variable setup instructions: [MySQL database](https://docs.railway.com/databases/mysql), [variables and references](https://docs.railway.com/variables), [Dockerfiles](https://docs.railway.com/builds/dockerfiles), and [health checks](https://docs.railway.com/deployments/healthchecks).

`create_all` creates missing tables but does not migrate existing columns. Use a migration tool before making future live schema changes. The Docker ignore rules exclude local `.env`, virtualenvs, and database files from the build context.
