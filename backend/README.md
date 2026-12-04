# backend

To install dependencies:

```bash
npm install
```

To configure the environment (then fill in the Rainbow variables):

```bash
cp .env.example .env
```

To start the local database (PostgreSQL on port 5432, pgAdmin on http://localhost:5050):

```bash
npm run docker:env
```

To apply migrations:

```bash
npx prisma migrate dev
```

To run:

```bash
npm run dev
```

To run the unit tests (no database needed):

```bash
npm test
```

To run the integration tests, which run the SQL queries against a throwaway PostgreSQL started by
[Testcontainers](https://node.testcontainers.org/) (Docker must be running; on SELinux systems such
as Fedora, the setup enables `TESTCONTAINERS_RYUK_PRIVILEGED` by itself):

```bash
npm run test:integration
```
