# Epic Insights - Student Intelligence Platform

## Project Structure
- /sync     - Daily Snowflake sync script (run manually each morning)
- /backend  - FastAPI REST API (deployed to Railway)
- /frontend - React app (deployed to Railway)

## Setup

### 1. Railway Setup
- Create two services in Railway: backend and frontend
- Add a Postgres database to Railway
- Copy the DATABASE_URL from Railway Postgres

### 2. Backend Deployment
- Connect /backend folder to Railway service
- Set environment variable: DATABASE_URL = your Railway Postgres URL

### 3. Frontend Deployment
- Connect /frontend folder to Railway service
- Set environment variable: VITE_API_URL = your backend Railway URL

### 4. Daily Sync (run on your laptop)
cd sync
cp .env.template .env
# Edit .env and add your DATABASE_URL from Railway
pip install -r requirements.txt
python sync.py
# Browser opens for Snowflake SSO login
# Takes ~5-10 minutes, all tables sync automatically

## Daily Usage
1. Open terminal
2. cd epic-insights/sync
3. python sync.py
4. Login via browser SSO when prompted
5. Done - app data is refreshed

## App URL
Share the Railway frontend URL with anyone at Epic - no login required.
