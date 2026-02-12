# Dockerization Walkthrough

I have successfully Dockerized the React frontend. It uses Nginx to serve the application and can be configured to point to any backend URL at runtime.

## Prerequisites
- Docker and Docker Compose installed.

## How to Run

### 1. Using Docker Compose (Recommended)
This is the easiest way to start the frontend.
```bash
docker compose up --build
```
- Access the app at `http://localhost:80`.
- Access the app at `http://localhost:80`.
- The backend API URL defaults to `http://localhost:3000/api` (proxied to your host machine).
- The container is configured to reach the backend running on your PC at port 3000.

### 2. Using Docker Run (Manual)
If you want to run the container manually and specify a different backend URL:

Build the image:
```bash
docker build -t gen3-mock-frontend .
```

Run the container:
```bash
docker run -p 8080:80 -e VITE_API_URL=http://your-backend-api:3000/api gen3-mock-frontend
```
- Access the app at `http://localhost:8080`.

## Configuration
- **VITE_API_URL**: Environment variable to set the backend API URL. This is injected into the Nginx configuration at startup.

## Files Created
- `Dockerfile`: Multi-stage build (Node.js build -> Nginx serve).
- `nginx.conf`: Nginx configuration with proxy support.
- `docker-compose.yml`: Compose file for easy orchestration.
- `.dockerignore`: Excludes unnecessary files from the build.
