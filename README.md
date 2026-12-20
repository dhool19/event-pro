# Event Pro

Event Pro is a full-stack event management app for discovering events, booking tickets, and checking attendees in at the venue. Organizers manage events from a dashboard, and attendees download PDF tickets with a unique QR code for each ticket in their booking.

## Features

| Who | What they can do |
| --- | --- |
| Attendees | Book multiple tickets for a free event in one registration, view bookings under **My Tickets**, download PDF tickets, cancel eligible bookings, view the venue pin and open Google Maps directions from **Event Details**. |
| Organizers | Create and edit drafts, publish and cancel their own events, set capacity and pricing, view attendance, scan ticket QR codes for check-in, and drag the map pin to the venue entrance before publish. |
| Admins | Access organizer functions across events. Public signup offers attendee and organizer accounts. |


## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, CSS, React QR Scanner |
| Backend | FastAPI, Pydantic, async SQLAlchemy, aiomysql |
| Database | MySQL, Alembic migrations |
| Authentication | JWT bearer tokens, Argon2 password hashing |
| Tickets | ReportLab and qrcode |
| Location | Geoapify for address autocomplete and map tiles, Leaflet and React Leaflet for interactive venue maps |

## Setup

1. Create and activate a Python environment.

2. Install dependencies:

```bash
python -m pip install -r requirements.txt
```

3. Run this statement in MySQL with an account that can create databases. Use a MySQL account with access to the new database and permission to apply schema migrations for the backend setup.

```sql
CREATE DATABASE event_pro CHARACTER SET utf8mb4;
```

4. Copy `.env.example` to `.env` and enter the database credentials.

5. Generate a JWT key with and add it to `.env` as `JWT_SECRET_KEY`: 

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

6. [Create a Geoapify account](https://myprojects.geoapify.com/login), create a project, and copy its API key. Add it to backend/.env as `GEOAPIFY_API_KEY`.

## Run the backend

From `backend/`, run the migrations and start the API.

```bash
alembic upgrade head
python -m uvicorn main:app --reload
```

## Run the frontend

1. Navigate to frontend directory and install dependencies:

```bash
npm install
```

2. Copy `.env.example` to `.env` in the frontend directory and add the backend URL.

3. Set `VITE_GEOAPIFY_TILE_KEY` in frontend/.env. In Geoapify’s Allowed HTTP Referers, add `http://localhost:5173` for local development and your frontend URL for deployment.

4. Start Frontend. Frontend will run at `http://localhost:5173`.

```bash
npm run dev
```

NOTE: QR scanning requires camera permission. Use localhost for local testing and HTTPS when accessing the app from another device.

## Try the booking and check-in flow

1. Sign up as an organizer and create a free event with a future start time and available capacity.
2. Publish the event from the organizer dashboard.
3. Sign in with a separate attendee account, open the event, and book two tickets.
4. Open **My Tickets** and download the PDF.
5. Sign back in as the organizer, open the event’s attendance view, and scan a QR code. Check that the corresponding ticket appears as checked in.
