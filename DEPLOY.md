# Put AI Diet Tracker online for free (Render + Neon)

You need about 20 minutes. Everything below is free.

- **Neon** keeps the database (free, never deleted).
- **Render** runs the backend at `https://gym-diet-api.onrender.com` (free; the API pings itself every 10 minutes so it doesn't sleep, see "Sleeping" below. If it ever does, the first request takes up to a minute and the app shows a "waking up the server" note).
- **GitHub** holds the backend code so Render can read it.

The APK `AI-Diet-Tracker-v1.1.0.apk` is already built for `https://gym-diet-api.onrender.com`.

---

## Step 1. Create the database on Neon

1. Go to https://neon.tech and sign up (Continue with Google or GitHub is fine).
2. When it asks you to create a project:
   - Project name: `gym-diet`
   - Postgres version: leave the default
   - Region: **AWS Asia Pacific (Singapore)** (closest to India)
   - Click **Create project**.
3. On the project dashboard, click **Connect** (top right).
4. In the box that opens, make sure it shows the **Connection string** (not the psql command), then click the copy icon.
   It looks like this:
   ```
   postgresql://neondb_owner:AbC123xyz@ep-cool-name-a1b2c3-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
   ```
5. Keep it somewhere private (Notes). It contains your database password: don't share it or put it in the code.

## Step 2. Put the backend code on GitHub

If your backend is already in a GitHub repo, replace its files with the ones in this zip instead
(`render.yaml` must sit at the top level of the repo, next to `requirements.txt`), commit, and go to Step 3.

1. Unzip `gym-diet-backend.zip` on your computer. You get a folder `gym-diet-backend`.
2. Go to https://github.com/new
   - Repository name: `gym-diet-backend`
   - Choose **Private**
   - Leave everything else unticked, click **Create repository**.
3. On the empty repo page, click the link **uploading an existing file**.
4. Open the `gym-diet-backend` folder, select **everything inside it** (the `app`, `alembic`, `scripts`, `tests` folders and the files such as `render.yaml`, `requirements.txt`, `alembic.ini`) and drag it into the browser.
   Drag the *contents*, not the folder itself, so `render.yaml` ends up at the top of the repo.
5. Wait until all files are listed, then click **Commit changes**.
6. Check: the repo's main page shows `render.yaml`, `requirements.txt` and the `app` folder at the top level.

## Step 3. Create the backend on Render

1. Go to https://render.com and sign up **with GitHub** (easiest, it connects your repos).
2. In the Render dashboard click **New +** → **Blueprint**.
3. Pick the `gym-diet-backend` repo. (If you don't see it, click "Configure GitHub" and give Render access to that repo.)
4. Render reads `render.yaml` and shows one web service named **gym-diet-api** on the **Free** plan.
   - Blueprint name: anything, e.g. `gym-diet`.
   - It asks for values for two variables:
     - **DATABASE_URL**: paste the Neon connection string from Step 1 (the whole thing starting with `postgresql://`).
     - **OPENAI_API_KEY**: your OpenAI key if you want the AI coach. You can leave it empty; everything else works without it.
   - `JWT_SECRET` is generated automatically. Don't change it later (that would log everyone out).
5. Click **Deploy Blueprint** (or **Apply**).
6. Open the **gym-diet-api** service and watch **Logs**. The first deploy takes about 3 to 5 minutes. You want to see:
   ```
   [check_env] Environment looks good.
   INFO  [alembic.runtime.migration] Running upgrade ...
   Uvicorn running on http://0.0.0.0:10000
   Your service is live
   ```
7. At the top of the service page, check the URL. It should be exactly
   **https://gym-diet-api.onrender.com**
   Open `https://gym-diet-api.onrender.com/health` in your browser. You should see `{"status":"ok"}`.

> **If Render shows a different URL** (for example `https://gym-diet-api-x7k2.onrender.com`, which happens when the name is taken),
> the APK won't reach it. Send that URL to Claude in the project and ask for a rebuild, or rebuild yourself:
> set `extra.apiUrl` in `mobile/app.json` to the new URL, raise `versionCode` by 1, and follow `BUILD_APK.md`.

## Step 4. Add your gyms

A new database has no gyms, and the app needs one before anyone can sign up.

1. In Neon, open your project → **SQL Editor** (left menu).
2. Paste this, change the names and cities to your real gyms, and click **Run**:
   ```sql
   INSERT INTO gym (name, location, created_at) VALUES
     ('Iron Paradise', 'Delhi', now()),
     ('Muscle Factory', 'Delhi', now());
   ```
   One line per gym, with a comma between lines. `location` is the city users pick first in the app.
3. Check: `https://gym-diet-api.onrender.com/gyms` now lists them.

## Step 5. Install the app and make yourself admin

1. Copy `AI-Diet-Tracker-v1.1.0.apk` to your phone and open it. Android asks to allow installs from this source; allow it.
   If v1.0.0 is installed, it installs as an update.
2. Open the app, pick your city and gym, and create your account.
   If a screen spins for a while, that's the free server waking up. Give it up to a minute.
3. To make your account an admin, run this in the Neon SQL Editor with your email:
   ```sql
   UPDATE "user" SET role = 'admin' WHERE email = lower('you@example.com');
   ```

## Good to know

- **Updates:** push new code to the GitHub repo (or upload changed files on github.com) and Render redeploys automatically. Database migrations run by themselves on every start.
- **Sleeping:** Render's free plan sleeps a service after 15 minutes with no requests. The API now keeps itself awake: every 10 minutes it calls its own public `/health` URL (Render sets `RENDER_EXTERNAL_URL` for it, so there's nothing to configure). You'll see `Keep-alive ping ... -> 200` in the Render logs.
  - It can't wake a server that's already asleep, so after a deploy (or if it ever does fall asleep) open the app or `https://gym-diet-api.onrender.com/health` once.
  - Running 24/7 uses about 744 of the 750 free instance hours Render gives a workspace each month, so keep it to this one free web service.
  - Settings, all optional: `KEEP_ALIVE_ENABLED=false` turns it off, `KEEP_ALIVE_INTERVAL_SECONDS` (default 600, min 60), `KEEP_ALIVE_URL` to ping a different URL.
  - Render's paid Starter plan never sleeps; set `KEEP_ALIVE_ENABLED=false` there.
- **Limits:** Render free gives 750 instance hours a month (enough for this one service all month). Neon free gives 0.5 GB of storage, plenty for a lot of meal logs.
- **Something broken?** Look at Render → gym-diet-api → **Logs**. `[check_env] ERROR` lines say which variable is wrong. Fix it in Render → gym-diet-api → **Environment**, then **Manual Deploy → Deploy latest commit**.

## All variables (Render → gym-diet-api → Environment)

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | Yes | Neon connection string. `postgres://` and `postgresql://` both work; `sslmode=require` is added for Neon if missing. |
| `JWT_SECRET` | Yes | Generated by Render. At least 32 random characters. The API refuses to start without it. Changing it logs everyone out. |
| `OPENAI_API_KEY` | For the AI coach | Without it, the chat replies with a friendly "AI unavailable" message. |
| `OPENAI_MODEL` | No | Main model for chat, text and photo logging. Default `gpt-5.6-luna`. |
| `OPENAI_VISION_MODEL` | No | Model for photo logging. Default: same as `OPENAI_MODEL`. |
| `OPENAI_FALLBACK_MODEL` | No | Tried once if the main model is refused (retired name, bad parameter). Default `gpt-5.4-mini`. Set it empty for no backup. |
| `OPENAI_TRANSCRIBE_MODEL` | No | Voice logging. Default `gpt-4o-mini-transcribe`. |

**Changing AI models later needs no new APK.** The app only calls our API; the model names live on the server. In Render, open gym-diet-api > Environment, add or edit `OPENAI_MODEL` (and `OPENAI_FALLBACK_MODEL` if you like), then Save. Render restarts the service with the new model in about a minute. Delete the variable to go back to the default. Check the Render logs for `OpenAI ... call failed` after a change: it means the name was refused and the backup model answered.
| `DEFAULT_TIMEZONE` | No | Default `Asia/Kolkata`. |
| `PYTHON_VERSION` | No | Set to 3.13 by `render.yaml`. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | Default 10080 (7 days). |
| `LOGIN_RATE_LIMIT_PER_MINUTE` | No | Default 10 per email. |
| `AI_RATE_LIMIT_PER_MINUTE` / `AI_RATE_LIMIT_PER_DAY` | No | Default 10 / 200 per user, to cap OpenAI cost. |
| `CORS_ORIGINS` | No | Only for a browser frontend. |
| `THREE_D_ENABLED` | No | Default `true`. Set `false` to switch off the 3D exercise view in every installed app (pages go back to photos and video within about 15 minutes, no new APK). The files under `media/3d` stop being served too. |

## Run locally

```
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env    # fill in values (the Neon URL works here too)
alembic upgrade head
uvicorn app.main:app --reload
pytest tests            # 196 tests
```

Admin scripts (Render's free plan has no shell, so run them on your computer with `DATABASE_URL` set to the Neon string):
```
python scripts/promote_admin.py you@example.com
python scripts/add_gym.py "Iron Paradise" "Delhi"
```
