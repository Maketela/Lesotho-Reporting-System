
# Lesotho Career Guidance & Employment Integration Platform

A production-ready full-stack web application for students, institutions, companies, and admins in Lesotho.

**Tech**: React (Create React App), Node.js + Express, Firebase Authentication, Firestore, Firebase Storage.

## Quick Start

### 1) Prerequisites
- Node.js 18+ and npm
- A Firebase project with Authentication, Firestore, and Storage enabled
- Service account JSON for Firebase Admin SDK (Backend)

### 2) Configure

#### Backend
Copy `.env.example` to `server/.env` and fill in values:
```
cp server/.env.example server/.env
```

#### Frontend
Copy `client/.env.example` to `client/.env` and fill in values:
```
cp client/.env.example client/.env
```

### 3) Install
```
cd server && npm install
cd ../client && npm install
```

### 4) Run (two terminals)
**Backend**
```
cd server
npm run dev
```
**Frontend**
```
cd client
npm start
```

The app opens at http://localhost:3000 and the API runs at http://localhost:4000

## Deployment
- Frontend: Firebase Hosting / Vercel / AWS Amplify
- Backend: Render / Railway / Fly.io / AWS / GCP Cloud Run
- Set environment variables the same as in `.env.example` files.

## Firestore Schema (Collections)
- `users` (one doc per user; role: admin|institution|student|company, profile data)
- `institutions` (name, contacts, profile fields, status)
- `faculties` (institutionId, name)
- `courses` (institutionId, facultyId, name, requirements:{minPoints, subjects}, capacity, waitlist)
- `applications` (studentId, institutionId, courseId, status: pending|admitted|rejected|waitlisted)
- `admissions` (institutionId, courseId, studentId, status)
- `companies` (name, profile, status: pending|approved|suspended)
- `jobs` (companyId, title, requirements:{points, certificates, experienceYears}, status)
- `notifications` (toUserId, type, message, meta, read:false)
- `documents` (ownerId, type, storagePath, url, verified:false)

## Security Rules (high-level)
- Students can write their own profiles/documents.
- Companies can write jobs they own; read matched students via backend endpoints only.
- Institutions can manage their own faculties, courses, and admissions.
- Admins can do everything.

See `firebase.rules` and `server/src/middleware/auth.js` for auth and verification.

## Matching & Constraints
- Student applications limited to **max 2 per institution** (enforced in backend).
- Students **cannot apply** if they **do not qualify** (requirements checked server-side).
- Institutions **cannot admit** the same student to multiple programs (enforced server-side).
- When a student **selects one offer**, backend auto-withdraws other admissions and **promotes waitlist** order.
- Graduates are **auto-matched to jobs** upon job post creation and when student profile updates; notifications are created and, if enabled, applications are filed on their behalf.

## Reports
Backend provides CSV/JSON endpoints for:
- Applications per institution/course
- Admissions outcomes
- Jobs and matches

---

