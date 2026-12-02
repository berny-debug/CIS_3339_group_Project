// B2: Return backend errors in one consistent JSON format.
function errorHandler(err, req, res, next) {
  // Let Express finish handling errors if a response already started.
  if (res.headersSent) {
    return next(err);
  }

  let status = err.statusCode || err.status || 500;
  let message;

  // Invalid or missing model fields.
  if (err.name === 'ValidationError') {
    status = 400;
    message = 'Please check the required fields and their values.';
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'An ID or field value is invalid.';
  } else if (err.code === 11000) {
    status = 400;
    message = 'A record with those details already exists.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'The request contains invalid JSON.';
  } else {
    // Only return approved messages, never raw database errors.
    const messages = {
      400: 'The request is invalid.',
      401: 'Please log in to continue.',
      403: 'You do not have permission to do that.',
      404: 'The requested resource was not found.',
      413: 'The request is too large.',
      500: 'An unexpected server error occurred.'
    };

    if (!Object.prototype.hasOwnProperty.call(messages, status)) {
      status = 500;
    }

    message = messages[status];
  }

  // Avoid logging the request, which can contain tokens or passwords.
  if (status === 500) {
    console.error('An unexpected server error occurred.');
  }

  res.status(status).json({ error: message });
}

module.exports = errorHandler;