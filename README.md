# QueueLess

## Description 

Book a queue token from your phone, watch your place in line live, and get an alert when a counter calls your number.

## Features and Functionality

- **Customers** pick a service center and a service, book a token (e.g. `G-004`), see their position and estimated wait update live, cancel if needed, and get a full-screen alert, a chime and a browser notification when they are called.
- **Staff** use the counter console to call the next token, start serving, complete, call again, or mark a no-show.
- **Display board** (`/display/<centerId>`) is a full-screen "Now serving" screen for a TV in the waiting area. It reads each called number aloud.
- **Admins** manage service centers, services, counters and staff accounts, and see today's numbers (tokens, waiting, served, average wait) plus recent activity.

## Technologies used

Built with React 19 + Vite + Tailwind CSS 4 on the frontend, Node + Express 5 + MongoDB (Mongoose) + Socket.IO on the backend.

## Requirements - Setup and installation instructions

- Node.js **20.19 or newer** (`node -v` to check)
- A MongoDB database: MongoDB Atlas (already set in `backend/.env`) or MongoDB installed locally

## Instructions to run application

From the `QueueLess` folder:

```bash
npm install        # installs root, backend and frontend packages
npm run seed       # creates the admin account and demo data (safe to run again)
npm run dev        # starts the API (port 5000) and the website (port 5173)
```

Open **http://localhost:5173**.

### Demo accounts (created by `npm run seed`)

| Role     | Email                    | Password       |
|----------|--------------------------|----------------|
| Admin    | admin@queueless.com      | Admin@123      |
| Staff    | staff1@queueless.com     | Staff@123      |
| Staff    | staff2@queueless.com     | Staff@123      |
| Staff    | staff3@queueless.com     | Staff@123      |
| Customer | customer@queueless.com   | Customer@123   |

Change these passwords (or skip the demo data with `npm run seed:admin`) before using the app for real. The admin email and password can be set with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in `backend/.env`.

### Try the live flow

Use three browser windows (one of them private/incognito, since each window keeps its own login):

1. **Customer** window: log in as the customer, open *City Care Hospital - OPD*, click **Get a token** on General Consultation.
2. **Staff** window: log in as `staff1@queueless.com`. Counter 1 serves General Consultation. Click **Call next token**.
3. **Display** window: on the center page click **Display board**, then **Turn on sound**.

When staff call the customer's number, the customer sees "It's your turn, go to Counter 1", and the display board flashes and announces it.

## Run it as one app (production / demo on other devices)

```bash
npm run build      # builds the React app into frontend/dist
npm start          # the backend now serves the website and the API on port 5000
```

Open **http://localhost:5000**. To use it from a phone on the same Wi-Fi, open `http://<your-PC's-IP>:5000` on the phone (find the IP with `ipconfig` on Windows; allow Node.js through Windows Firewall if asked).

## Configuration (`backend/.env`)

| Variable         | What it does                                                        |
|------------------|---------------------------------------------------------------------|
| `PORT`           | API port (default 5000)                                             |
| `MONGO_URI`      | MongoDB connection string                                           |
| `JWT_SECRET`     | Long random string that signs login tokens                          |
| `JWT_EXPIRES_IN` | How long a login lasts (default `1d`)                               |
| `CLIENT_URL`     | Frontend address(es) allowed to call the API, comma separated       |
| `APP_TIMEZONE`   | Token numbers restart at midnight in this zone (default `Asia/Kolkata`) |
| `DNS_SERVERS`    | DNS used to look up `mongodb+srv` Atlas addresses; `system` = your own |

`backend/.env.example` lists them all. `.env` is in `.gitignore`, so it is not pushed to GitHub; share it with teammates privately.

## Troubleshooting

| Problem | Fix |
|---|---|
| `MongoDB Connection Failed` | In MongoDB Atlas, open **Network Access** and add your current IP (or `0.0.0.0/0` while testing). Check the password in `MONGO_URI`. |
| `querySrv ENOTFOUND` / `ECONNREFUSED` | Your network can't look up the Atlas address. Set `DNS_SERVERS=system` (or `1.1.1.1`) in `backend/.env`, or use a local MongoDB: `MONGO_URI=mongodb://127.0.0.1:27017/QueueLess`. |
| `Port 5000 is already in use` | Close the other program using it, or set `PORT=5001` in `backend/.env` and start the frontend with `VITE_BACKEND_URL=http://localhost:5001`. |
| Website says "Can't reach the QueueLess server" | The backend isn't running. Check the `[api]` lines in the terminal. |
| Display board is silent | Browsers block sound until you click: press **Turn on sound** once. |
| Staff page says "No counter assigned to you" | Log in as admin, go to **Dashboard → Counters**, edit a counter and pick the staff member. |

## How the queue works

- Every service has its own line. Token numbers restart at 1 each day per service, with the service's letter in front (`G-001`, `P-001`).
- Numbers are handed out atomically, so two people booking at the same moment never get the same number.
- A customer can hold one active token per service.
- Staff always call the lowest waiting number for their counter's service. Two counters serving the same service never get the same token.
- Estimated wait = people ahead × minutes per customer ÷ open counters for that service.
- Tokens still waiting at midnight are closed as *Expired*.
- Every completed, missed and cancelled token is recorded in service history for the admin dashboard.

## Project structure - Application Architecture

```
QueueLess/
├── package.json            one-command install / dev / build / start
├── backend/
│   ├── server.js           Express app, Socket.IO, serves frontend/dist when built
│   ├── config/db.js        MongoDB connection
│   ├── models/             User, ServiceCenter, Service, Counter, Token, ServiceHistory, Sequence
│   ├── controllers/        auth, serviceCenter, service, token, queue, staff, admin
│   ├── routes/             one file per controller
│   ├── middleware/         auth (JWT), roles, errors
│   ├── services/queueService.js   token numbering, wait estimates, live queue snapshot
│   ├── sockets/queueSocket.js     real-time events
│   └── scripts/seed.js     admin + demo data
└── frontend/src/
    ├── pages/              Home, Login, Register, Centers, CenterDetail, MyTokens,
    │                       StaffConsole, DisplayBoard, admin/* (dashboard tabs)
    ├── components/         Layout, TokenSlip, CallAlert, ProtectedRoute, ui
    ├── context/            auth and toast providers
    ├── hooks/              live queue + socket hooks
    └── api/, lib/          axios client, socket, formatting, sounds
```

## API

All routes are under `/api`. 🔒 = needs `Authorization: Bearer <token>`.

| Method | Route | Who |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | anyone |
| GET | `/auth/me` | 🔒 any |
| GET | `/service-centers`, `/service-centers/:id` | anyone |
| POST / PUT | `/service-centers`, `/service-centers/:id` | 🔒 admin |
| GET | `/services/center/:centerId` | anyone |
| POST / PUT | `/services`, `/services/:id` | 🔒 admin |
| GET | `/queue/center/:centerId` (live snapshot) | anyone |
| POST | `/tokens/book` | 🔒 customer |
| GET | `/tokens/my`, `/tokens/:id` | 🔒 customer |
| PATCH | `/tokens/:id/cancel` | 🔒 customer |
| GET | `/staff/counters`, `/staff/counters/:counterId` | 🔒 staff, admin |
| POST | `/staff/counters/:counterId/call-next` \| `start` \| `complete` \| `skip` \| `recall` | 🔒 staff, admin |
| GET | `/admin/stats`, `/admin/history`, `/admin/centers`, `/admin/services`, `/admin/counters`, `/admin/users` | 🔒 admin |
| POST / PUT / DELETE | `/admin/counters`, `/admin/counters/:id` | 🔒 admin |
| POST / PATCH | `/admin/users`, `/admin/users/:id` | 🔒 admin |
| GET | `/health` | anyone |

Socket.IO events: clients emit `center:join` / `center:leave` with a center id; the server emits `queue:updated` (to a center), `token:announce` (display board), and `token:called` / `token:updated` (to the customer).

## Application Screenshots

### Login Page
![Login Page](screenshots/login.png)

### Main Page
![Main Page](screenshots/main1.png)
![Main Page](screenshots/main2.png)
![Main Page](screenshots/main3.png)

### Customer Dashboard
![Customer Dashboard](screenshots/customerdashboard1.png)
![Customer Dashboard](screenshots/customerdashboard2.png)

### Staff Dashboard
![Staff Dashboard](screenshots/staffdashboard.png)

### Admin Dashboard
![Admin Dashboard](screenshots/admindashboard.png)

### Live screen
![Live screen](screenshots/livescreen.png)

### CodeZero
![CodeZero](screenshots/code0chat.png)
![CodeZero](screenshots/code0gitree.png)
![CodeZero](screenshots/code0functions.png)
![CodeZero](screenshots/code0graph.png)

### AI Development and tasks using Code0  

I used CodeZero to:
- bring the QueueLess project into my workspace
- search for key functions
- explore the codebase structure
- get instant explanations via the chat 

I used CodeZero to explore, understand and navigate the QueueLess codebase during development.

Development Activities:

1. Repository Integration and Codebase Exploration
- Added the saiaitkar/queueless repository to the CodeZero graph.
- Used CodeZero to explore the project structure and dependencies.
- Independently verified the folder structure in VS Code.
- Outcome: Gained a better understanding of the project architecture.

2. Function Search and Code Navigation
- Searched for the bookToken function using CodeZero.
- Located its implementation in backend/controllers/tokenController.js.
- Independently checked the function in VS Code.
- Outcome: Quickly identified the token-booking logic.

3. Queue Logic Understanding
- Read backend/services/queueService.js with CodeZero.
- Explored how token positions and estimated waiting times are calculated.
- Independently reviewed the implementation and related logic.
- Outcome: Understood the queue calculation process.

4. Real-Time Socket Communication
- Asked CodeZero Chat how the display board receives token:called events.
- Used its explanation to understand the Socket.IO event flow.
- Independently checked the relevant socket and display-board code.
- Outcome: Better understood real-time token updates.

5. Code Understanding and Verification
- Used CodeZero Chat to clarify unfamiliar functions and their relationships.
- Cross-checked the explanations against the actual source code.
- Outcome: Improved code understanding and made project navigation easier.

### Limitations

- **Internet Dependency**: Requires a stable internet connection.
- **Waiting-Time Accuracy**: Estimated waiting times may vary.
- **Server Availability**: Server downtime can interrupt services.
- **Notification Delays**: Real-time notifications may be delayed.
- **Staff Dependency**: Requires staff to update queue statuses correctly.