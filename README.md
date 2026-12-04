# Lwendo Procurement Frontend

Independent React/Vite application for the Lwendo Procurement API. The frontend communicates with the backend over HTTP and does not import backend source code.

## Run locally

Start the backend from its own project folder:

```powershell
cd .\Lwendo-backend
npm run dev
```

In another terminal, start the frontend:

```powershell
cd .\Lwendo-frontend
npm install
npm run dev
```

Vite runs at `http://localhost:5173`. Configure the backend's `CLIENT_URL` to that exact origin. Production and any additional allowed frontend origins can be listed in `CLIENT_URLS` as a comma-separated allowlist.

## API configuration

Set `VITE_API_BASE_URL` in the frontend `.env` file. `.env.example` contains the local backend URL:

```text
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

For a deployed backend, set this variable to its HTTPS API base URL, ending in `/api/v1`. Frontend environment variables are separate from backend environment variables; never place backend secrets in this project.

## Staff access

The application restores a staff session from an HTTP-only cookie when it
loads. The first administrator uses the one-time `/register-admin` page and a
registration key configured only on the backend. After setup, only an
authenticated administrator can register additional administrator accounts.
The backend assigns permissions; the browser never chooses them or receives
the bootstrap key or backend email shared secrets.

For cross-origin production use, configure the backend with the exact deployed
frontend origin in `CLIENT_URL` or `CLIENT_URLS`. The backend must use HTTPS and
a private `SESSION_SECRET` so secure session cookies work between the Vercel
frontend and Render backend.

## Project areas

- `src/components/layout` — navigation and shared application shell
- `src/components/dashboard` — dashboard overview components
- `src/components/categories` — category forms, hierarchy selectors and category paths
- `src/components/suppliers` — supplier forms and category-coverage UI
- `src/components/products` — product forms and supplier listings
- `src/components/requests` — request and item forms, table and details
- `src/components/ui` — reusable buttons, dialogs, loading/error/empty states and notifications
- `src/pages` — route-level screens
- `src/services` — API configuration and backend endpoint modules
- `src/context` — restored staff authentication state and permissions
- `src/hooks` — request data loading and refresh
- `src/utils` — shared formatting and category hierarchy helpers

Dashboard, categories, suppliers, products and procurement requests use live API data. Category records support a parent/subcategory hierarchy; request items and products can use the shared category selector, supplier coverage stores category references, and product supplier listings use the existing supplier-listing endpoints. Other navigation modules remain placeholders until their backend workflows are implemented.
