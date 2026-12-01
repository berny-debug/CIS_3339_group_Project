const jwt = require('jsonwebtoken');

function requireAuth(req, res, next) {
  const authorization = req.get('Authorization') || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return res.status(401).json({ message: 'A valid authorization token is required' });
  }

  try {
    const user = jwt.verify(token, process.env.JWT_SECRET);
    if (!user.orgId || !['viewer', 'editor'].includes(user.role)) {
      return res.status(401).json({ message: 'A valid authorization token is required' });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'A valid authorization token is required' });
  }
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication is required' });
    }
    if (req.user.role !== role) {
      return res.status(403).json({ message: 'You do not have permission to do that' });
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };
