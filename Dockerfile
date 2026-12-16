FROM python:3.12-slim@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app
COPY requirements.txt ./
# Retain the accelerated HTTP and event loop implementations without
# development reload, WebSocket or environment-loader extras.
RUN python -m pip install --no-cache-dir -r requirements.txt httptools uvloop \
    && python -m pip check \
    && python -m pip uninstall -y pip

RUN useradd --uid 1000 --create-home --user-group resolve \
    && install -d -o resolve -g resolve /app/database
COPY backend/ ./backend/
COPY frontend/ ./frontend/
COPY README.md CHANGELOG.md ./

USER resolve
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["python", "-c", "from urllib.request import urlopen; urlopen('http://127.0.0.1:8000/health', timeout=3).close()"]
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--no-access-log"]
