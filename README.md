# TaskFlow — Full-Stack Task & Project Management System

**Module:** UDE5007CM Web Development (Coventry University Group)  
**Live Deployment URL:** https://taskflow-fullstack-cw.onrender.com/  

TaskFlow is a full-stack web application designed to help individuals and small teams organize projects, manage tasks, track deadlines, and collaborate via task comments.

---

## 1. System Architecture & Tech Stack
* **Frontend:** HTML5, CSS3, Bootstrap 5.3, Vanilla JavaScript (ES6+ Fetch API)
* **Backend:** Node.js, Express.js (RESTful API architecture)
* **Database:** PostgreSQL (Hosted on Neon Cloud with SSL/TLS)
* **Security:** `bcryptjs` password hashing, JSON Web Tokens (`JWT`), `helmet` HTTP security headers, `express-rate-limit`, `cors`, `express-validator`, and parameterized SQL queries.
* **Cloud Hosting:** Render Web Service (TLS termination, reverse proxy, continuous deployment from GitHub)

---

## 2. Database Schema & ER Diagram

The PostgreSQL database is normalized to **Third Normal Form (3NF)** and consists of four related tables (`users`, `projects`, `tasks`, `comments`) with foreign key constraints and cascading deletes (`ON DELETE CASCADE`).

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : "owns (1:N)"
    PROJECTS ||--o{ TASKS : "contains (1:N)"
    TASKS ||--o{ COMMENTS : "has (1:N)"
    USERS ||--o{ COMMENTS : "writes (1:N)"

    USERS {
        int id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        varchar role
        timestamptz created_at
    }

    PROJECTS {
        int id PK
        varchar title
        text description
        int owner_id FK
        timestamptz created_at
    }

    TASKS {
        int id PK
        int project_id FK
        varchar title
        text description
        varchar status
        varchar priority
        date due_date
        timestamptz created_at
        timestamptz updated_at
    }

    COMMENTS {
        int id PK
        int task_id FK
        int user_id FK
        text content
        timestamptz created_at
    }
```

---

## 3. Installation Guide (Local Setup)

### Prerequisites
* Node.js (v18 or higher) and npm
* PostgreSQL database instance (local or cloud such as Neon)

### Steps
1. **Clone the repository:**
   ```bash
   git clone [https://github.com/](https://github.com/)<your-username>/taskflow-fullstack-cw.git
   cd taskflow-fullstack-cw
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```
   Required variables in `.env`:
   ```env
   PORT=3000
   NODE_ENV=development
   DATABASE_URL=postgresql://<user>:<password>@<host>:<port>/<database>?sslmode=require
   JWT_SECRET=<your_secret_key>
   JWT_EXPIRES_IN=24h
   CLIENT_ORIGIN=http://localhost:3000
   ```
4. **Initialize the database schema:**
   Run the SQL script located at `database/schema.sql` against your PostgreSQL database:
   ```bash
   psql "$DATABASE_URL" -f database/schema.sql
   ```
5. **Start the application:**
   ```bash
   npm start
   ```
   The application will be available at `http://localhost:3000`.

---

## 4. User Guide

1. **Registration & Login:** Navigate to `https://taskflow-fullstack-cw.onrender.com/`. Switch to the **Register** tab to create an account (username, email, password min 6 chars) or use **Login** to sign in. Upon authentication, a JWT is issued and stored in `localStorage`.
2. **Managing Projects:**
   * Click **+ New** in the *My Projects* sidebar to create a project.
   * Click any project in the list to view its tasks.
   * Use **Edit Project** or **Delete** in the workspace header to modify or remove a project.
3. **Managing Tasks:**
   * Click **+ Add Task** inside an active project to create a task with a title, description, status (`To Do`, `In Progress`, `Done`), priority (`Low`, `Medium`, `High`), and due date.
   * Use the **Status Filter** dropdown or **Search** bar to filter tasks dynamically.
   * Click **Edit** on any task card to update its status/details, or **Delete** to remove it.
4. **Task Comments:** Click **Comments** on any task card to view the discussion thread and post new comments.
5. **Logout:** Click **Logout** in the top navigation bar to clear session credentials.

---

## 5. RESTful API Documentation

All endpoints under `/api/projects` and `/api/tasks` require the HTTP header:  
`Authorization: Bearer <JWT_TOKEN>`

| Method | Endpoint | Auth | Description | Success / Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | No | Register a new user account | `201 Created`, `400`, `409` |
| `POST` | `/api/auth/login` | No | Authenticate user and return JWT | `200 OK`, `400`, `401` |
| `GET` | `/api/auth/me` | Yes | Retrieve current user profile | `200 OK`, `401`, `403` |
| `GET` | `/api/projects` | Yes | List all projects owned by user | `200 OK`, `401` |
| `POST` | `/api/projects` | Yes | Create a new project | `201 Created`, `400`, `401` |
| `PUT` | `/api/projects/:id` | Yes | Update an existing project | `200 OK`, `400`, `404` |
| `DELETE` | `/api/projects/:id` | Yes | Delete a project and its tasks | `200 OK`, `404` |
| `GET` | `/api/tasks/project/:projectId` | Yes | Get all tasks for a project | `200 OK`, `404` |
| `POST` | `/api/tasks` | Yes | Create a new task | `201 Created`, `400`, `403` |
| `PUT` | `/api/tasks/:id` | Yes | Update a task | `200 OK`, `400`, `404` |
| `DELETE` | `/api/tasks/:id` | Yes | Delete a task | `200 OK`, `404` |
| `GET` | `/api/tasks/:id/comments` | Yes | Retrieve comments for a task | `200 OK`, `401` |
| `POST` | `/api/tasks/:id/comments` | Yes | Post a comment on a task | `201 Created`, `400` |
| `GET` | `/api/health` | No | Service health check | `200 OK` |