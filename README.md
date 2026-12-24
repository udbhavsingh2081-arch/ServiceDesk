# ServiceDesk — Employee Service Request Management System

ServiceDesk is a centralized internal enterprise portal where employees raise IT, HR, and Facilities service requests, support agents investigate and resolve them, department managers assign work and monitor SLA deadlines, and administrators manage users, departments, categories, SLA policies, and audit logs.

## Technology Stack & Architecture Decision
- **Backend:** Node.js, Express.js (MVC + Service Layer), REST APIs
- **Frontend:** EJS, `ejs-mate`, Bootstrap 5, HTML5, CSS3, JavaScript
- **Database:** MySQL 8 with Sequelize ORM & Sequelize CLI migrations
- **Security:** `bcryptjs`, `express-session`, `helmet`, `express-rate-limit`, `csrf-sync`, Joi validation, Multer safe file uploads
- **Scheduler:** `node-cron` for automated SLA breach detection and escalation

> **Stack Decision:** While the internship handbook suggests React + PostgreSQL, this project uses **EJS + Bootstrap 5** and **MySQL + Sequelize** to align with existing stack proficiency while still delivering full relational tables, foreign keys, transactions, indexes, migrations, REST APIs, and Docker containerization.

## Prerequisites
- Node.js 20+ and npm
- MySQL 8.0 (or Docker + Docker Compose)

## Local Setup (Non-Docker)
1. Copy `.env.example` to `.env` and set your MySQL credentials (`DB_USER`, `DB_PASSWORD`, `DB_NAME`).
2. Install dependencies:
   ```powershell
   npm install
   ```
3. Create the database in MySQL:
   ```powershell
   npx sequelize-cli db:create
   ```
4. Run migrations and seed initial data:
   ```powershell
   npm run db:migrate
   npm run db:seed
   ```
5. Start the application:
   ```powershell
   npm run dev
   ```
   Open `http://localhost:3000`.

## Docker Setup
1. Set `DB_PASSWORD` and `SESSION_SECRET` in `.env` (or use defaults for local testing).
2. Build and start containers:
   ```powershell
   docker compose up --build
   ```
3. Run migrations and seed inside the app container:
   ```powershell
   docker compose exec app npx sequelize-cli db:migrate
   docker compose exec app npx sequelize-cli db:seed:all
   ```

## Demo Accounts (Seeded)
All seeded demo accounts use password: `Password@123` (for local/demo use only — change before production).
- **Admin:** `admin@servicedesk.local`
- **IT Manager:** `it.manager@servicedesk.local`
- **HR Manager:** `hr.manager@servicedesk.local`
- **Facilities Manager:** `facilities.manager@servicedesk.local`
- **IT Agent:** `it.agent@servicedesk.local`
- **Employee:** `employee@servicedesk.local`

## Known Limitations
- Outbound SMTP email notifications are not enabled in the initial release (in-app notifications are used).
- Real-time WebSocket chat is out of scope; request comments are used for communication.
