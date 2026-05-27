# ==========================================
# Stage 1: Build the React Frontend
# ==========================================
FROM node:20-alpine AS frontend-builder

WORKDIR /app

# Install Node dependencies
COPY package*.json ./
RUN npm ci

# Copy sources and build
COPY . .
RUN npm run build

# ==========================================
# Stage 2: Serve using FastAPI Python backend
# ==========================================
FROM python:3.12-alpine

WORKDIR /app

# Install Python requirements
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy server entrypoint and assets from Stage 1
COPY server.py ./
COPY --from=frontend-builder /app/dist ./dist

# Set production environment variables
ENV HOST=0.0.0.0
ENV PORT=8000

EXPOSE 8000

# Start server
CMD ["python", "server.py"]
