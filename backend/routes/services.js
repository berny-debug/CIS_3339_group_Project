const express = require('express');
const router = express.Router();

const { requireAuth, requireRole } = require('../auth/authMiddleWare');
const { withOrg } = require('../auth/orgScope');
const { services, events } = require('../models/models');

const serviceFields = ['name', 'description', 'status'];

function pickFields(source, fields) {
  return fields.reduce((result, field) => {
    if (Object.prototype.hasOwnProperty.call(source, field)) {
      result[field] = source[field];
    }
    return result;
  }, {});
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const records = await services.find(withOrg({}, req)).sort({ updatedAt: -1 });
    return res.json(records);
  } catch (error) {
    return next(error);
  }
});

router.get('/id/:id', requireAuth, async (req, res, next) => {
  try {
    const service = await services.findOne(withOrg({ _id: req.params.id }, req));
    if (!service) {
      return res.status(404).json({ message: 'Service not found' });
    }
    return res.json(service);
  } catch (error) {
    return next(error);
  }
});

router.get('/search', requireAuth, async (req, res, next) => {
  const query = {};
  switch (req.query.searchBy) {
    case 'name':
      query.name = { $regex: req.query.name || '', $options: 'i' };
      break;
    case 'description':
      query.description = { $regex: req.query.description || '', $options: 'i' };
      break;
    default:
      return res.status(400).json({ message: 'Invalid searchBy value' });
  }

  try {
    return res.json(await services.find(withOrg(query, req)));
  } catch (error) {
    return next(error);
  }
});

router.post('/', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    await services.create({
      ...pickFields(req.body, serviceFields),
      org: req.user.orgId
    });
    return res.status(200).send('New service created successfully');
  } catch (error) {
    return next(error);
  }
});

router.put('/update/:id', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const service = await services.findOneAndUpdate(
      withOrg({ _id: req.params.id }, req),
      { $set: pickFields(req.body, serviceFields) },
      { new: true, runValidators: true }
    );
    if (!service) {
      return res.status(404).json({ message: 'Service not found' });
    }
    return res.status(200).send('Service updated successfully');
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const serviceFilter = withOrg({ _id: req.params.id }, req);
    const service = await services.findOne(serviceFilter);
    if (!service) {
      return res.status(404).json({ message: 'Service not found' });
    }

    const linkedEvents = await events.find(
      withOrg({ services: req.params.id }, req)
    );
    if (linkedEvents.length) {
      return res.status(400).json({
        message: 'Service can not be deleted since it is being used by events.'
      });
    }

    await services.findOneAndDelete(serviceFilter);
    return res.status(200).send('Service deleted successfully');
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
