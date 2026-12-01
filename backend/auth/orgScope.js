const mongoose = require('mongoose');

function withOrg(filter, req, field = 'org') {
  if (!req.user?.orgId || !mongoose.isValidObjectId(req.user.orgId)) {
    throw new Error('Authenticated user organization is missing');
  }

  return { ...filter, [field]: new mongoose.Types.ObjectId(req.user.orgId) };
}

module.exports = { withOrg };
