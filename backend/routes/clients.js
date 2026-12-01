const express = require('express');
const router = express.Router();

const { requireAuth, requireRole } = require('../auth/authMiddleWare');
const { withOrg } = require('../auth/orgScope');
const { clients, events } = require('../models/models');

const clientFields = ['firstName', 'middleName', 'lastName', 'email', 'phoneNumber', 'address'];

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
    res.json(await clients.find(withOrg({}, req, 'orgs')));
  } catch (error) {
    next(error);
  }
});

router.get('/id/:id', requireAuth, async (req, res, next) => {
  try {
    const client = await clients.findOne(withOrg({ _id: req.params.id }, req, 'orgs'));
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }
    return res.json(client);
  } catch (error) {
    return next(error);
  }
});

router.get('/search', requireAuth, async (req, res, next) => {
  const query = {};

  switch (req.query.searchBy) {
    case 'name': {
      const filters = [];
      if (req.query.firstName) {
        filters.push({ firstName: { $regex: req.query.firstName, $options: 'i' } });
      }
      if (req.query.lastName) {
        filters.push({ lastName: { $regex: req.query.lastName, $options: 'i' } });
      }
      if (filters.length) {
        query.$and = filters;
      }
      break;
    }
    case 'number':
      if (req.query.phoneNumber) {
        query['phoneNumber.primary'] = { $regex: req.query.phoneNumber, $options: 'i' };
      }
      break;
    default:
      return res.status(400).json({ message: 'Invalid searchBy value' });
  }

  try {
    return res.json(await clients.find(withOrg(query, req, 'orgs')));
  } catch (error) {
    return next(error);
  }
});

router.post('/', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    await clients.create({
      ...pickFields(req.body, clientFields),
      orgs: [req.user.orgId]
    });
    return res.status(200).send('New client created successfully');
  } catch (error) {
    return next(error);
  }
});

router.put('/update/:id', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const client = await clients.findOneAndUpdate(
      withOrg({ _id: req.params.id }, req, 'orgs'),
      { $set: pickFields(req.body, clientFields) },
      { new: true, runValidators: true }
    );
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }
    return res.status(201).send('Client updated successfully');
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const clientFilter = withOrg({ _id: req.params.id }, req, 'orgs');
    const client = await clients.findOne(clientFilter);
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }

    const registrations = await events.find(withOrg({ attendees: req.params.id }, req));
    if (registrations.length) {
      return res.status(406).json({ message: "Client is signed up for events and can't be deleted." });
    }

    await clients.findOneAndDelete(clientFilter);
    return res.status(200).send('Client deleted successfully');
  } catch (error) {
    return next(error);
  }
});

router.get('/byzip', requireAuth, async (req, res, next) => {
  try {
    const results = await clients.aggregate([
      {
        $match: withOrg({ 'address.zip': { $exists: true, $ne: '' } }, req, 'orgs')
      },
      {
        $group: {
          _id: '$address.zip',
          count: { $sum: 1 }
        }
      }
    ]);
    return res.json(results);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
