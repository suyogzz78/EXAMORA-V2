export const errorHandler = (err, req, res, next) => {
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(', ') });
  }
  if (err.name === 'CastError') return res.status(400).json({ message: `Invalid ${err.path}` });
  if (err.code === 11000) return res.status(409).json({ message: `${Object.keys(err.keyValue)[0]} already exists` });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Payload too large' });

  const status = err.statusCode || err.status || 500;
  if (status >= 500) console.error(err);
  // Don't leak internals in production
  res.status(status).json({
    message: status >= 500 && process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
};
