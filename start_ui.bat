@echo off
cd /d "%~dp0"
if not defined CI_PYTHON_BACKEND_URL set CI_PYTHON_BACKEND_URL=http://127.0.0.1:8082
python -m uvicorn app:app --host 127.0.0.1 --port 8091
