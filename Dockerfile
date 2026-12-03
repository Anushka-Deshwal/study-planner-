FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY backend/requirements.txt /app/backend/requirements.txt
RUN python -m pip install --no-cache-dir -r /app/backend/requirements.txt

RUN useradd --system --create-home --uid 10001 app
COPY --chown=app:app backend/ /app/backend/
COPY --chown=app:app frontend/ /app/frontend/

USER app
WORKDIR /app/backend

CMD ["sh", "-c", "python -c \"from database import Base, engine; import models; Base.metadata.create_all(bind=engine)\" && exec uvicorn main:app --host 0.0.0.0 --port \"${PORT:-8000}\""]
