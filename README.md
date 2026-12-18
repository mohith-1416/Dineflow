# Dineflow

Dineflow is a restaurant operations dashboard with orders, kitchen tickets, tables, reservations, menu, inventory, reports, and payment recording.

## Requirements

- Node.js 22.12 or later
- MongoDB running locally or a reachable MongoDB connection string

## Run locally

1. Configure and start the API:

   ```powershell
   cd .\server
   npm install
   Copy-Item .env.example .env
   ```

   Set `MONGODB_URI`, a `JWT_SECRET` of at least 32 characters, and `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in `server/.env`. The seed password must be at least 12 characters.

   ```powershell
   npm run seed
   npm run dev
   ```

   Running the seed command synchronizes the admin password with `SEED_ADMIN_PASSWORD` and loads the Indian sample menu.

2. In a second terminal, start the client:

   ```powershell
   cd .\client
   npm install
   npm run dev
   ```

3. Open [http://localhost:5173/](http://localhost:5173/) and sign in with the administrator email and password from `server/.env`.

The API listens on port 4000 by default. Update `CLIENT_ORIGIN` if the client runs on a different origin.

## Public deployment (Render + MongoDB Atlas)

The root `render.yaml` defines a Render API service and static client. To deploy:

1. Push this project to a Git repository and connect that repository to Render using **New → Blueprint**.
2. Create a MongoDB Atlas database and database user. Set Atlas network access to permit connections from Render; use a strong, database-specific password and grant only the required database access.
3. In the Render Blueprint setup, provide `MONGODB_URI`, `SEED_ADMIN_EMAIL`, and a new, private `SEED_ADMIN_PASSWORD` (at least 12 characters). The blueprint generates `JWT_SECRET` automatically. Never reuse the local development password or commit deployment secrets.
4. Deploy the services. The client URL is `https://dineflow-dashboard.onrender.com`; the API health check is `https://dineflow-api.onrender.com/api/health`. If you change either service name, update `CLIENT_ORIGIN` and `VITE_API_URL` in the Render dashboard to match, then redeploy the client.
5. After the API is healthy, open its Render Shell and run `npm run seed` from the service root to create the administrator and initial restaurant data.

Render's free web service may sleep when idle, so the first request after inactivity can take longer. Online payments remain disabled unless you add the matching `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` as private API environment variables.

## Orders and kitchen

Create an order from **Orders → New order**, choose a table, add dishes, and select **Send to kitchen**. New orders start as `pending` and appear on the **Kitchen** page. Kitchen staff can advance tickets through preparing, ready, and served.

## Menu and currency

The sample menu contains Indian vegetarian and non-vegetarian dishes, with local food photos for the seeded dishes. Photo credits are listed in `client/public/menu-images/credits.txt`. Prices are displayed and charged in INR; existing numeric menu prices are interpreted as rupees, without currency conversion. Edit the seed menu in `server/src/seed.js` or manage dishes in the dashboard.

Inventory tracks ingredients used across the menu, with an estimated purchase cost per kg or litre shown in INR. Seed costs are examples and should be adjusted to match local supplier prices.

The workspace and restaurant are set to Reddy in Andhra Pradesh, India, with India Standard Time selected by default. The seeded administrator is also named Reddy.

## Payments

Cash, card-terminal, and UPI entries can be recorded after payment is received outside Dineflow.

For online checkout, add Razorpay test credentials to `server/.env`:

```env
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_test_key_secret
```

Restart the API after changing `.env`. Dineflow creates Razorpay orders server-side, verifies payment signatures, captures authorized payments, and marks bills paid only after confirmation. Never commit `.env` or expose `RAZORPAY_KEY_SECRET`. Use Razorpay test credentials before switching to live keys.

## Checks

```powershell
cd .\server
npm test
```

```powershell
cd .\client
npm run build
npm run lint
```
