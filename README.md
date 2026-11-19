# ProstaOmic AI

## MongoDB configuration

The backend connects to MongoDB using `MONGODB_URI` and `MONGODB_DATABASE`.
Defaults are `mongodb://localhost:27017` and `prostate_app`. Set the variables
before starting the backend to use a different MongoDB deployment, including
MongoDB Atlas:

```powershell
$env:MONGODB_URI = "mongodb+srv://<username>:<password>@<cluster-host>/?retryWrites=true&w=majority"
$env:MONGODB_DATABASE = "prostate_app"
python server.py
```

Keep credentials out of source control. The backend checks the MongoDB
connection at startup; if it is unavailable, it logs the failure and uses the
local `prostate_records.db` SQLite database instead. The `/health` endpoint
reports which database is active.

## Frontend API connection

The frontend connects to `http://localhost:8000` by default. To use a backend
running at a different address, set `VITE_API_BASE_URL` in
`frontend/.env.local` (for example, `VITE_API_BASE_URL=http://192.168.1.20:8000`)
and restart the Vite development server. The backend must be reachable from the
browser, and its CORS configuration must allow the frontend's origin.
