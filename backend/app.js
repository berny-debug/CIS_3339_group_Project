// This is the main file for the backend

// import functionalities
const express = require('express');
const mongoose = require('mongoose');
const morgan = require('morgan');
const errorHandler = require('./middleware/errorHandler');

const cors = require('cors');
// allow using a .env file
require('dotenv').config(); //require the dotenv

// creates a new instance of express application
const app = express();
const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';

if (corsOrigin === '*') {
  throw new Error('CORS_ORIGIN must be a single origin, not a wildcard');
}

// add cors header to the server
app.use(
  cors({
    origin: corsOrigin
  })
);

// suppress mongoose warning to prepare for new version
mongoose.set('strictQuery', false);

// sets up mongoose for the mongoDB connection
mongoose
  .connect(process.env.MONGO_URL)
  .then(() => {
    console.log('Database connection Success!');
  })
  .catch((err) => {
    console.error('Mongo Connection Error', err);
  });

// declare port number for the api
const PORT = process.env.PORT || 3000;

// setup and access request body
app.use(express.json());
app.use(morgan('dev'));

// B2: Public health check showing the current database connection status.
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    db: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected'
  });
});

// setup middle ware for routes
app.use('/clients', require('./routes/clients'));
app.use('/events', require('./routes/events'));
app.use('/org', require('./routes/org'));
app.use('/services', require('./routes/services'));
app.use('/users', require('./routes/users'));

// B2: Forward unmatched URLs to the shared handler as 404 errors.
app.use((req, res, next) => {
  const error = new Error('The requested resource was not found.');
  error.statusCode = 404;
  next(error);
});

// B2: Register the shared error handler after all routes.
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});