const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const { requireAuth, requireRole } = require('../auth/authMiddleWare');
const { withOrg } = require('../auth/orgScope');
const { events, clients, services } = require('../models/models');

const eventFields = ['name', 'services', 'date', 'address', 'description'];

function pickFields(source, fields) {
  return fields.reduce((result, field) => {
    if (Object.prototype.hasOwnProperty.call(source, field)) {
      result[field] = source[field];
    }
    return result;
  }, {});
}

async function servicesBelongToOrg(serviceIds, req) {
  if (!Array.isArray(serviceIds)) {
    return false;
  }
  const uniqueIds = [...new Set(serviceIds)];
  return (await services.countDocuments(withOrg({ _id: { $in: uniqueIds } }, req))) === uniqueIds.length;
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const records = await events.find(withOrg({}, req)).sort({ date: -1 });
    return res.json(records);
  } catch (error) {
    return next(error);
  }
});

router.get('/id/:id', requireAuth, async (req, res, next) => {
  try {
    const event = await events.findOne(withOrg({ _id: req.params.id }, req));
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    return res.json(event);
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
    case 'date':
      query.date = req.query.eventDate;
      break;
    default:
      return res.status(400).json({ message: 'Invalid searchBy value' });
  }

  try {
    return res.json(await events.find(withOrg(query, req)));
  } catch (error) {
    return next(error);
  }
});

router.get('/client/:id', requireAuth, async (req, res, next) => {
  try {
    const client = await clients.exists(withOrg({ _id: req.params.id }, req, 'orgs'));
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }
    return res.json(await events.find(withOrg({ attendees: req.params.id }, req)));
  } catch (error) {
    return next(error);
  }
});

router.get('/client/:id/not-registered', requireAuth, async (req, res, next) => {
  try {
    const client = await clients.exists(withOrg({ _id: req.params.id }, req, 'orgs'));
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }
    const records = await events.find(
      withOrg({ attendees: { $nin: [req.params.id] } }, req)
    );
    return res.json(records);
  } catch (error) {
    return next(error);
  }
});

router.get('/attendees/:id', requireAuth, async (req, res, next) => {
  try {
    const event = await events.findOne(withOrg({ _id: req.params.id }, req));
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    const attendeeIds = event.attendees.map((attendee) => attendee.toString());
    const attendees = await clients.find(
      withOrg({ _id: { $in: attendeeIds } }, req, 'orgs')
    );
    return res.json(attendees);
  } catch (error) {
    return next(error);
  }
});

router.get('/service/:id', requireAuth, async (req, res, next) => {
  try {
    const service = await services.exists(withOrg({ _id: req.params.id }, req));
    if (!service) {
      return res.status(404).json({ message: 'Service not found' });
    }
    const records = await events
      .find(withOrg({ services: { $in: [req.params.id] } }, req))
      .select({ _id: 1, name: 1, date: 1, address: { line1: 1 } })
      .lean();
    return res.json(records);
  } catch (error) {
    return next(error);
  }
});

router.post('/', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const eventData = pickFields(req.body, eventFields);
    if (eventData.services && !(await servicesBelongToOrg(eventData.services, req))) {
      return res.status(404).json({ message: 'One or more services not found' });
    }

    await events.create({
      ...eventData,
      org: req.user.orgId,
      attendees: []
    });
    return res.status(200).send('New event created successfully');
  } catch (error) {
    return next(error);
  }
});

router.put('/update/:id', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const eventData = pickFields(req.body, eventFields);
    if (
      Object.prototype.hasOwnProperty.call(eventData, 'services') &&
      !(await servicesBelongToOrg(eventData.services, req))
    ) {
      return res.status(404).json({ message: 'One or more services not found' });
    }

    const event = await events.findOneAndUpdate(
      withOrg({ _id: req.params.id }, req),
      { $set: eventData },
      { new: true, runValidators: true }
    );
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    return res.status(200).send('Event updated successfully');
  } catch (error) {
    return next(error);
  }
});

router.put('/register', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const { event: eventId, client: clientId } = req.query;
    if (!mongoose.isValidObjectId(eventId) || !mongoose.isValidObjectId(clientId)) {
      return res.status(404).json({ message: 'Client or event not found' });
    }

    const [event, client] = await Promise.all([
      events.exists(withOrg({ _id: eventId }, req)),
      clients.exists(withOrg({ _id: clientId }, req, 'orgs'))
    ]);
    if (!event || !client) {
      return res.status(404).json({ message: 'Client or event not found' });
    }

    const updatedEvent = await events.findOneAndUpdate(
      withOrg({ _id: eventId, attendees: { $ne: clientId } }, req),
      { $addToSet: { attendees: clientId } },
      { new: true }
    );
    if (!updatedEvent) {
      const eventStillExists = await events.exists(withOrg({ _id: eventId }, req));
      if (!eventStillExists) {
        return res.status(404).json({ message: 'Client or event not found' });
      }
      return res.status(200).json({ message: 'Already registered' });
    }
    return res.status(200).json(updatedEvent);
  } catch (error) {
    return next(error);
  }
});

router.put('/deregister', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const { event: eventId, client: clientId } = req.query;
    if (!mongoose.isValidObjectId(eventId) || !mongoose.isValidObjectId(clientId)) {
      return res.status(404).json({ message: 'Client or event not found' });
    }

    const [event, client] = await Promise.all([
      events.exists(withOrg({ _id: eventId }, req)),
      clients.exists(withOrg({ _id: clientId }, req, 'orgs'))
    ]);
    if (!event || !client) {
      return res.status(404).json({ message: 'Client or event not found' });
    }

    const updatedEvent = await events.findOneAndUpdate(
      withOrg({ _id: eventId, attendees: clientId }, req),
      { $pull: { attendees: clientId } },
      { new: true }
    );
    if (!updatedEvent) {
      const eventStillExists = await events.exists(withOrg({ _id: eventId }, req));
      if (!eventStillExists) {
        return res.status(404).json({ message: 'Client or event not found' });
      }
      return res.status(200).json({ message: 'Not registered' });
    }
    return res.status(200).json(updatedEvent);
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const event = await events.findOne(withOrg({ _id: req.params.id }, req));
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    if (event.attendees.length) {
      return res.status(400).json({ message: "Event has attendees and can't be deleted." });
    }
    await events.findOneAndDelete(withOrg({ _id: req.params.id }, req));
    return res.status(200).send('Event deleted successfully');
  } catch (error) {
    return next(error);
  }
});

router.get('/attendance', requireAuth, async (req, res, next) => {
  try {
    const twoMonthsAgo = new Date();
    twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
    const records = await events
      .find(withOrg({ date: { $gte: twoMonthsAgo } }, req))
      .sort({ date: 1 });
    return res.json(records);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
