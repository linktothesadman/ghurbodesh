# GhurboDesh for Render (or any Docker host): builds the React website, then runs the Flask API that serves it.

# 1. Build the website (web/dist)
FROM node:22-slim AS web
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# 2. Run the API with the built website next to it
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 HOST=0.0.0.0
WORKDIR /app
COPY api/requirements.txt api/requirements.txt
RUN pip install --no-cache-dir -r api/requirements.txt
COPY api/ api/
COPY --from=web /app/web/dist web/dist
WORKDIR /app/api
# Render gives the port in $PORT; config.py reads it (5000 when it is not set).
EXPOSE 5000
CMD ["python", "run.py"]
