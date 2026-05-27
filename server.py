import os
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="DASOW Link-in-Bio Server")

# Allow CORS for development environments
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DIST_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dist")

# Ensure dist exists to prevent startup failure
if not os.path.exists(DIST_DIR):
    os.makedirs(DIST_DIR, exist_ok=True)
    with open(os.path.join(DIST_DIR, "index.html"), "w") as f:
        f.write("<!DOCTYPE html><html><body><h1>Vite build empty. Run 'npm run build' first!</h1></body></html>")

# Serve assets folder
assets_path = os.path.join(DIST_DIR, "assets")
if not os.path.exists(assets_path):
    os.makedirs(assets_path, exist_ok=True)

app.mount("/assets", StaticFiles(directory=assets_path), name="assets")

# Single Page Application fallback to index.html for all other paths
@app.get("/{catchall:path}")
async def serve_spa(catchall: str):
    index_file = os.path.join(DIST_DIR, "index.html")
    if os.path.exists(index_file):
        return FileResponse(index_file)
    return {"error": "index.html not found. Please run build."}

if __name__ == "__main__":
    import uvicorn
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", 8000))
    print(f"🚀 Starting DASOW Bio Server on http://{host}:{port}")
    uvicorn.run("server:app", host=host, port=port, reload=False)
