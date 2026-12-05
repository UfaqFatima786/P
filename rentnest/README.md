# RentNest — Property Rental Management Portal

A MERN-stack rental portal for **Admins, Owners, Agents and Tenants**.
Owners list properties (with ImageKit photos), admins approve them, agents handle assigned listings,
and tenants search, send inquiries and request visits.

- **Frontend:** React 18 + Vite, React Router, plain CSS (red · orange · pink theme, **light & dark mode**)
- **Backend:** Node.js, Express, MongoDB + Mongoose
- **Auth:** JWT + bcrypt (bcryptjs) · **Uploads:** ImageKit (required)
- **Maps:** Leaflet + OpenStreetMap (no API key) · **Email:** nodemailer (optional SMTP)

## Project structure

```
rentnest/
├── backend/    Express API  (models, routes, middleware, seed script)
└── frontend/   React app    (landing page, auth, role dashboards)
```

## Setup

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env      # then fill in the values (see below)
npm run seed              # optional: demo users + sample listings (clears existing data!)
npm run dev               # http://localhost:5000
```

`.env` values:

| Variable | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random string (16+ chars) |
| `CLIENT_URL` | Frontend origin(s) allowed by CORS, comma separated |
| `IMAGEKIT_PUBLIC_KEY` / `IMAGEKIT_PRIVATE_KEY` / `IMAGEKIT_URL_ENDPOINT` | From your ImageKit dashboard → Developer options |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | *Optional.* For visit emails. If empty, emails are skipped and only logged to the console. Gmail: `smtp.gmail.com`, port 587, use an **App Password** |

> The ImageKit **private key stays on the backend only**. React asks `GET /api/upload/auth`
> for a short-lived signature and uploads straight to ImageKit.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev               # http://localhost:5173  (proxies /api to :5000)
```
For production set `VITE_API_URL` (see `frontend/.env.example`) to your deployed API, e.g. `https://your-api.com/api`.

## Test credentials (after `npm run seed`)

| Role | Email | Password |
|---|---|---|
| Admin | admin@rentnest.com | Admin@123 |
| Owner | owner@rentnest.com | Owner@123 |
| Agent | agent@rentnest.com | Agent@123 |
| Tenant | tenant@rentnest.com | Tenant@123 |

Seeded listings use placeholder stock photos. Listings you create yourself use real ImageKit uploads.

## Roles & permissions

| Role | Can do |
|---|---|
| **Admin** | Dashboard stats, create users / change roles / suspend, approve · reject · remove listings, assign agents, view all inquiries & visits |
| **Owner** | Create/edit/delete **own** listings, upload photos, assign an agent, set availability (Available / Rented / Unavailable), see requests on own listings and respond to them |
| **Agent** | See **assigned** properties, manage their inquiries, confirm · reschedule · reject · complete visits, add internal notes |
| **Tenant** | Search/filter approved + available listings, view gallery, send inquiries, request visits, cancel a **pending** visit, see only own requests |

Public signup can only create Owner / Agent / Tenant. Admin accounts are created by the seed script or by another admin.

## Key rules (all enforced in the backend)

- New listings are **Pending** and hidden until an admin approves. Editing a listing sends it back to Pending.
- Public search returns only **Approved + Available** listings; marking a property **Rented** removes it from search (records remain).
- Only tenants can create inquiries / visit requests, and only for approved + available properties.
- Tenants can only see/cancel their own requests; owners/agents only manage requests for their own / assigned properties.
- Rent, bedrooms, bathrooms, area and visit dates are validated server-side.
- Images must come from a real ImageKit upload: the server checks the `fileId` with ImageKit (exists, URL matches, JPG/PNG/WebP, ≤ 3 MB). Typed-in URLs are rejected. Old files are deleted from ImageKit by `fileId` on replace/delete.
- Passwords are hashed and never returned by the API. Staff-only notes are never sent to tenants.

## API summary

| Module | Endpoints |
|---|---|
| Auth | `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me` |
| Users | `GET /api/users` · `POST /api/users` · `GET /api/users/agents` · `PUT /api/users/:id` · `PATCH /api/users/:id/status` |
| Properties | `POST /api/properties` · `GET /api/properties` · `GET /api/properties/:id` · `GET /api/properties/manage/list` · `PUT/DELETE /api/properties/:id` · `PATCH /api/properties/:id/review` · `PATCH /api/properties/:id/availability` |
| Assignments | `POST/GET /api/assignments` · `DELETE /api/assignments/property/:propertyId` |
| Inquiries | `POST/GET /api/inquiries` · `PATCH /api/inquiries/:id/status` |
| Visits | `POST/GET /api/visits` · `PATCH /api/visits/:id/status` |
| Upload | `GET /api/upload/auth` |
| Admin | `GET /api/admin/stats` |

Browse filters: `location, search, propertyType, minRent, maxRent, bedrooms, sort (newest|rent_asc|rent_desc), page, limit`.

## Demo walk-through (instructor scenario)

1. Log in as **Admin** → *Users* → create an Owner, Agent and Tenant (or use the seeded ones).
2. Log in as **Owner** → *Add listing* → Rs. 45,000, upload photos → status is **Pending**.
3. **Admin** → *Listings* → Approve (and assign the agent from the dropdown). It now shows in public search.
4. **Tenant** → search → open the property → *Request a visit* → status **Pending**.
5. **Agent** → *Visits* → Confirm or Reschedule. Tenant sees the update in *My requests*.
6. **Owner** → set availability to **Rented** → listing disappears from search.
7. Authorization checks: a tenant calling `PATCH /api/properties/:id/review`, an owner editing someone else's listing, or a tenant reading another tenant's request all return **403/404**.

## Bonus features included

| Bonus | Where to find it |
|---|---|
| **Map view** | *Browse → Map* tab shows every matching listing with a pin. Owners drop a pin in the listing form (click the map or "Find location on map"). Detail page shows a mini map. |
| **Pagination & sorting** | Browse page: newest / rent low→high / rent high→low, 9 per page |
| **Saved / favourite properties** | Heart on every card (tenants) → *Saved* page in the navbar |
| **Email on visit confirmed / rescheduled / rejected** | Sent to the tenant automatically (needs SMTP in `.env`) |
| **Property comparison** | Compare icon on cards (up to 3) → *Compare* page with "Best" highlights, rent per sq ft |
| **Dashboard charts** | Admin: donut + 6-month activity chart. Owner: listing / availability / visit donuts + avg rating |
| **Tenant reviews** | After an owner/agent marks a visit **Completed**, the tenant sees *Rate this visit*. One review per visit; average shown on cards and detail page. Admin can delete reviews via `DELETE /api/reviews/:id` |

### Extra features added
- **In-app notifications (bell icon):** new inquiry / visit request, visit decisions, listing approved/rejected, agent assigned, new review. Polls every 30 s.
- **Average rating** on property cards, detail page, compare page and owner dashboard.

New endpoints: `GET /api/properties/compare?ids=` · `GET /api/properties?map=1` · `GET/POST/DELETE /api/favorites` · `GET/POST /api/reviews` · `DELETE /api/reviews/:id` · `GET /api/reviews/property/:id` · `GET /api/notifications` · `PATCH /api/notifications/read-all`.

After pulling these changes run `npm install` in **both** folders (adds `nodemailer` and `leaflet`), then `npm run seed` again to get demo coordinates, a completed visit and a review.

## Security notes
Never commit `.env`, the JWT secret or the ImageKit private key (already in `.gitignore`).
