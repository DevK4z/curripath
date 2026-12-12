FROM python:3.12-slim

WORKDIR /app

# Install Vietnamese-capable Unicode DejaVu TTF fonts for ReportLab PDF export
RUN apt-get update && apt-get install -y --no-install-recommends \
    fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /app/storage

COPY core /app/core
COPY api /app/api
COPY data /app/data

RUN pip install --no-cache-dir -e /app/core -e /app/api

ENV CURRIPATH_DATA_DIR=/app/data
ENV CURRIPATH_DB_PATH=/app/storage/curripath.db
ENV PORT=8000

EXPOSE 8000

CMD ["sh", "-c", "uvicorn curripath_api.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
