# Backend

This implementation is for NodeJS based on [Express](https://expressjs.com/) and [MongoDB](https://www.mongodb.com/) and uses [mongoose](https://mongoosejs.com/) as the ODM.

## Project setup

Install all dependencies.

    npm install

### Before startup
You need to setup a MongoDB database (can be local or remote).

Make sure you have a collection named 'org' in your database that contains at least one organization with the orgid listed in your environment variable (see below).

An example document inside the org collection in the DB could look like:
```
{
    "_id" : ObjectId("64e0380b3cc28d087655693b"),
    "name" : "Community Center"
}
```

The database also needs to contain users with hashed passwords and their role. We provide a sample script to create hashed passwords. Please read more about hased password with bcrypt https://heynode.com/blog/2020-04/salt-and-hash-passwords-bcrypt/. There should be at least one user with the viewer role and one with the editor role.

An example document inside the 'users' collection in the DB could look like:
```
{
    "_id" : ObjectId("64e03e5e3cc28d0886756963"),
    "username" : "marry",
    "role" : "editor",
    "password" : "$2b$10$Vt4jS2ORVImiuyhvAbS1DO8tnEUB0buUUadpFVoho6TfJXzKbRi8a",
    "org" : ObjectId("64e0380b3cc28d087655693b")
}
```

Setup a .env file with the following variables:

    MONGO_URL= that is the Mongo URL connection string
    PORT= e.g.3000
    ORG_ID = that is the orgid
    JWT_SECRET=this can be a randomly generated string. It is used to verify JWT tokens
    CORS_ORIGIN=http://localhost:5173

### Compiles and hot-reloads for development

To start up the backend for devlopment run:

    npm start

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

Backend errors use the format `{"error":"message"}`. Malformed JSON returns 400, unknown URLs return 404, and unexpected errors return 500 with a generic message that does not expose the original error.

With the backend running, these PowerShell commands check the health route, a 400 response, and a 404 response:

```powershell
curl.exe -i http://localhost:3000/health
curl.exe -i -X POST http://localhost:3000/health -H "Content-Type: application/json" --data "{invalid"
curl.exe -i http://localhost:3000/this-route-does-not-exist
```

## Postman Documentation

More details about the API endpoints can be be found at <https://documenter.getpostman.com/view/25012176/2s9Y5Zv1xz>
