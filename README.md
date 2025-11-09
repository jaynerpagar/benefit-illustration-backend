# Benefit Illustration Backend

Node.js Express backend for the Benefit Illustration assignment using MySQL and Sequelize.

## Prerequisites

- Node.js 18+
- MySQL 8+

## Setup

1. Install dependencies:
   ```sh
   npm install
   ```
2. Copy `.env.example` to `.env` and update values:
   ```sh
   cp .env.example .env
   ```
3. Configure database credentials in `.env` and `config/config.cjs` if you customize migration environments. Optional keys include `LOG_LEVEL` for adjusting Winston logging verbosity and `HASH_KEY` when you want a dedicated key for request hashing utilities; both fall back to sensible defaults if omitted.

## Available Scripts

- `npm run start` – start the server in production mode.
- `npm run dev` – start the server with hot reload using nodemon.
- `npm run migrate` – run pending Sequelize migrations.
- `npm run seed` – seed the database using Sequelize seeders.
- `npm test` – execute Jest and Supertest suites.

## Running Locallys

1. Ensure MySQL is running and the target database exists.
2. Run migrations and seed data as needed:
   ```sh
   npm run migrate
   npm run seed
   ```
3. Start the API in development mode:
   ```sh
   npm run dev
   ```

API will be reachable at `http://localhost:3000` by default (or the port you set via `PORT`).

## Testing

Run all automated tests:
```sh
npm test
```

## Scaling Guidance

For large-scale batch processing guidance (worker queues, batch endpoints, observability, and cost tips), see [`SCALE.md`](SCALE.md).
