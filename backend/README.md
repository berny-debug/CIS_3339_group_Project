# Backend

This implementation is for NodeJS based on [Express](https://expressjs.com/) and [MongoDB](https://www.mongodb.com/) and uses [mongoose](https://mongoosejs.com/) as the ODM.

## Project setup

Install all dependencies.

    npm install

### Database configuration

A MongoDB database is required. The database can be hosted locally or remotely using MongoDB Atlas.

Create a `.env` file in the backend directory with the following variables:

```dotenv
MONGO_URL=<MongoDB connection string>
PORT=3000
ORG_ID=64e0380b3cc28d087655693b
JWT_SECRET=<secure random secret>
CORS_ORIGIN=http://localhost:5173
SEED_VIEWER_USERNAME=user
SEED_VIEWER_PASSWORD=user
SEED_EDITOR_USERNAME=admin
SEED_EDITOR_PASSWORD=admin
```

Use a dedicated MongoDB database for the course project. The database user must have read and write permissions for the project database.

For MongoDB Atlas, make sure the connecting computer's IP address is authorized in the IP Access List.

### Automated database initialization (D1)

Manual collection setup and separate password hashing are no longer required.

After installing dependencies and configuring the `.env` file, run the following command from the backend directory:

```bash
npm run db:init
```

This command executes `scripts/initDb.js`, which automatically initializes the database with the data required to use and grade the application.

The initialization script creates:

- One organization matching the configured ORG_ID.
- One viewer account.
- One editor account.
- Three representative clients.
- Three representative services.
- Two representative events.
- Three event registrations.

Account passwords are hashed using bcrypt before being stored in MongoDB. Plaintext passwords are not stored in the users collection.

The script validates the required environment variables before connecting to MongoDB. If configuration or initialization fails, the script reports an error and exits with a nonzero exit code.

The initialization script can be executed multiple times without creating duplicate seed records. Normal initialization does not require clearing the database.

### Demo accounts

Both demo accounts are available after successful database initialization.

| Username | Password | Role |
|----------|----------|--------|
| user | user | Viewer |
| admin | admin | Editor |

The viewer account provides read-only access, while the editor account can perform authorized create, update, delete, and registration operations.

### Initialization verification

The initialization script was tested successfully using MongoDB Atlas.

The following record counts were produced:

| Collection | First run | Second run |
|------------|-----------|------------|
| Organizations | 1 | 1 |
| Users | 2 | 2 |
| Clients | 3 | 3 |
| Services | 3 | 3 |
| Events | 2 | 2 |

Running `npm run db:init` a second time produced identical record counts, confirming duplicate prevention for the tested seed records.

Additional testing confirmed:

- Missing environment variables are detected.
- Invalid configuration returns exit code 1.
- The backend successfully connects to MongoDB.
- The viewer account successfully logs in with HTTP 200.
- The editor account successfully logs in with HTTP 200.
- All three sample clients appear in the frontend.
- All three sample services appear in the frontend.
- Both sample events appear on the dashboard.
- Event attendance displays three total registrations.

### Security notes

Use dedicated course-project credentials and restrict database permissions to the project database.

Do not reuse personal or production credentials.

Share the working environment configuration through the approved course submission method.

Rotate or disable course-project credentials after grading is complete.

### Compiles and hot-reloads for development

To start up the backend for development run:

    npm start

The backend runs on port 3000 by default when configured as shown above.

## Authentication and organization access

Log in through `POST /users/login` to receive a bearer token. Include it as
`Authorization: Bearer <token>` on client, event, and service API requests.
Reads require a valid token; create, update, delete, register, and deregister
operations require a token for an editor account.

The server takes the organization ID from the signed token created at login,
not from a request body or URL. Client queries scope through the `orgs` field;
event and service queries scope through `org`. CORS allows the single origin
configured by `CORS_ORIGIN` (defaults to `http://localhost:5173` for local
development).

## Error handling and health check

`GET /health` does not require a token. It returns HTTP 200 with the server status and MongoDB connection status, for example:

```json
{"status":"ok","db":"disconnected"}
```

When the database is successfully connected, the response is:

```json
{"status":"ok","db":"connected"}
```

Backend errors use the format `{"error":"message"}`. Malformed JSON returns 400, unknown URLs return 404, and unexpected errors return 500 with a generic message that does not expose the original error.

With the backend running, these PowerShell commands check the health route, a 400 response, and a 404 response:

```powershell
curl.exe -i http://localhost:3000/health
curl.exe -i -X POST http://localhost:3000/health -H "Content-Type: application/json" --data "{invalid"
curl.exe -i http://localhost:3000/this-route-does-not-exist
```

## Postman Documentation

More details about the API endpoints can be found at <https://documenter.getpostman.com/view/25012176/2s9Y5Zv1xz>