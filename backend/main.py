
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes import users, subjects, tasks, planner

frontend_origins = [
    origin.strip()
    for origin in os.getenv(
        "FRONTEND_ORIGINS",
        "http://127.0.0.1:5500,http://localhost:5500",
    ).split(",")
    if origin.strip()
]

app = FastAPI(
    title="Study Planner API",
    description="Secure weekly study planning API.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=frontend_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/")
def home():
    return {"message": "Study Planner Backend is running!"}


app.include_router(users.router)
app.include_router(subjects.router)
app.include_router(tasks.router)
app.include_router(planner.router)

