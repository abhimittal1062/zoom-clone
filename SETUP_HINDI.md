# Zoom Clone ko A se Z tak kaise chalana hai

## 1. Required software

Install these first:

- Node.js 20 or later
- Python 3.11 or later
- Git
- Chrome or Edge

## 2. Backend run karo

```bash
cd backend
python -m venv .venv
```

Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

macOS/Linux:

```bash
source .venv/bin/activate
```

Dependencies:

```bash
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

Backend URLs:

- API: http://localhost:8000
- Swagger: http://localhost:8000/docs

Database and sample data first startup par automatically create honge.

## 3. Frontend run karo

New terminal:

```bash
cd frontend
npm install
```

`.env.example` ko `.env.local` naam se copy karo:

```bash
cp .env.example .env.local
npm run dev
```

Windows par manually file copy kar sakte ho.

Frontend kholo:

http://localhost:3000

## 4. Demo test

1. Dashboard par `New Meeting` click karo.
2. Camera/mic permission allow karo.
3. Preview se meeting join karo.
4. Invite link copy karo.
5. Incognito window mein invite link kholo.
6. Dusra display name enter karke join karo.
7. Mute, video, participant list, remove participant aur end meeting test karo.

## 5. GitHub upload

Root folder se:

```bash
git init
git add .
git commit -m "Build full-stack Zoom clone"
git branch -M main
git remote add origin YOUR_GITHUB_REPOSITORY_URL
git push -u origin main
```

Repository public karna mat bhoolna.

## 6. Frontend Vercel deployment

1. GitHub repository ko Vercel mein import karo.
2. Root Directory `frontend` select karo.
3. Environment variables add karo:
   - `NEXT_PUBLIC_API_URL=https://YOUR_BACKEND_DOMAIN`
   - `NEXT_PUBLIC_WS_URL=wss://YOUR_BACKEND_DOMAIN`
4. Deploy karo.

## 7. Backend Render deployment

1. Render mein New Web Service create karo.
2. Same GitHub repository select karo.
3. Root Directory `backend` rakho.
4. Runtime Docker select karo, ya:
   - Build: `pip install -r requirements.txt`
   - Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. Environment variables:
   - `FRONTEND_URL=https://YOUR_VERCEL_DOMAIN`
   - `DATABASE_URL=sqlite:////var/data/zoom_clone.db`
6. Persistent disk `/var/data` par mount karo. SQLite restart ke baad retain rahega.
7. Backend redeploy karo.
8. Vercel variables mein final backend URL update karke redeploy karo.

## 8. Important deployment checks

- Production frontend HTTPS par hona chahiye, tabhi camera/mic work karega.
- WebSocket URL production mein `wss://` hona chahiye.
- Backend CORS `FRONTEND_URL` se correct Vercel domain allow karega.
- Two devices/networks se test karo.
- Restrictive networks ke liye TURN server required ho sakta hai.

## 9. Submission form

`SUBMISSION_FORM.txt` kholo. Sirf GitHub aur deployed link replace karke form mein paste karo.
