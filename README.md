# StudySync

StudySync is a static frontend connected to a FastAPI backend and MySQL database.

## Run locally

1. Follow the database and backend steps in [backend/README.md](./backend/README.md).
2. Follow the frontend server steps in [frontend/README.md](./frontend/README.md).

## Railway deployment

The root [Dockerfile](./Dockerfile) runs the API and serves the frontend on the same origin. Follow the Railway/MySQL deployment instructions in [backend/README.md](./backend/README.md). Configure secrets in Railway Variables; never upload local `.env` files.

The application does not yet include schema migrations. The container creates missing tables on startup; use a migration system before changing live database schemas.
