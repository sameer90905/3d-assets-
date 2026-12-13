# ANANDARA Character Studio

Local-first 3D character production, visual QA, and approval workspace for the ANANDARA MMORPG (Unreal Engine 5.5).

## Installation & Launch

```powershell
cd D:\ANANDARA_ENGINE\character-studio
npm install
```

Start the local backend (port `3001`) and Vite frontend (port `5173`) in two terminals:

```powershell
# Terminal 1: Local Node.js API & asset server
npm run server

# Terminal 2: Vite + React + Three.js dev server
npm run dev
```

Open `http://localhost:5173` in your browser.

## Production Build

```powershell
npm run build
```
