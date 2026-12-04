
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const path = require('path');
const crypto = require('crypto');

require('dotenv').config({
  path: path.join(__dirname, '../.env')
});

const {
  orgs,
  users,
  clients,
  services,
  events
} = require('../models/models');

// Validate environment configuration
function validateConfig() {
  const required = [
    'MONGO_URL',
    'PORT',
    'ORG_ID',
    'JWT_SECRET',
    'CORS_ORIGIN',
    'SEED_VIEWER_USERNAME',
    'SEED_VIEWER_PASSWORD',
    'SEED_EDITOR_USERNAME',
    'SEED_EDITOR_PASSWORD'
  ];

  const missing = required.filter(
    (key) => !process.env[key]?.trim()
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing environment variables: ${missing.join(', ')}`
    );
  }

  if (!/^[a-fA-F0-9]{24}$/.test(process.env.ORG_ID)) {
    throw new Error('ORG_ID must be a valid MongoDB ObjectId');
  }

  if (
    process.env.SEED_VIEWER_USERNAME ===
    process.env.SEED_EDITOR_USERNAME
  ) {
    throw new Error('Demo usernames must be different');
  }
}

// Generate consistent IDs to prevent duplicate seed records
function seedId(name) {
  const hash = crypto
    .createHash('sha256')
    .update(`${process.env.ORG_ID}:${name}`)
    .digest('hex')
    .slice(0, 24);

  return new mongoose.Types.ObjectId(hash);
}

// Insert a record only if it does not already exist
async function seedRecord(model, data) {
  const record = new model(data);
  await record.validate();

  return model.findOneAndUpdate(
    { _id: data._id },
    { $setOnInsert: record.toObject() },
    { upsert: true, new: true, runValidators: true }
  );
}

// Create or update a dedicated demo account
async function seedUser(username, password, role, orgId) {
  const hashedPassword = await bcrypt.hash(password, 10);

  await users.findOneAndUpdate(
    { username, org: orgId },
    {
      $set: {
        password: hashedPassword,
        role
      },
      $setOnInsert: {
        _id: seedId(`user:${username}`),
        username,
        org: orgId
      }
    },
    { upsert: true, new: true, runValidators: true }
  );
}

async function initializeDatabase() {
  try {
    validateConfig();

    console.log('Connecting to MongoDB...');

    await mongoose.connect(process.env.MONGO_URL, {
      serverSelectionTimeoutMS: 10000
    });

    console.log('Connected to MongoDB.');

    const orgId = new mongoose.Types.ObjectId(
      process.env.ORG_ID
    );

    // Prevent duplicate usernames within an organization
    await users.collection.createIndex(
      { username: 1, org: 1 },
      { unique: true }
    );

    // Create organization
    await seedRecord(orgs, {
      _id: orgId,
      name: 'Group 18 Community Center'
    });

    console.log('Organization ready.');

    // Create viewer and editor accounts
    await seedUser(
      process.env.SEED_VIEWER_USERNAME,
      process.env.SEED_VIEWER_PASSWORD,
      'viewer',
      orgId
    );

    await seedUser(
      process.env.SEED_EDITOR_USERNAME,
      process.env.SEED_EDITOR_PASSWORD,
      'editor',
      orgId
    );

    console.log('Viewer and editor accounts ready.');

    // Create sample clients
    const sampleClients = [
      {
        _id: seedId('client-1'),
        firstName: 'John',
        lastName: 'Smith',
        email: 'john@example.com',
        phoneNumber: { primary: '713-555-0101' },
        address: { city: 'Houston', zip: '77001' },
        orgs: [orgId]
      },
      {
        _id: seedId('client-2'),
        firstName: 'Emily',
        lastName: 'Johnson',
        email: 'emily@example.com',
        phoneNumber: { primary: '713-555-0102' },
        address: { city: 'Richmond', zip: '77469' },
        orgs: [orgId]
      },
      {
        _id: seedId('client-3'),
        firstName: 'Michael',
        lastName: 'Brown',
        email: 'michael@example.com',
        phoneNumber: { primary: '713-555-0103' },
        address: { city: 'Sugar Land', zip: '77479' },
        orgs: [orgId]
      }
    ];

    for (const client of sampleClients) {
      await seedRecord(clients, client);
    }

    console.log('Sample clients ready.');

    // Create sample services
    const sampleServices = [
      {
        _id: seedId('service-1'),
        name: 'Food Assistance',
        description: 'Food assistance for local families.',
        status: 'active',
        org: orgId
      },
      {
        _id: seedId('service-2'),
        name: 'Career Counseling',
        description: 'Employment and career support.',
        status: 'active',
        org: orgId
      },
      {
        _id: seedId('service-3'),
        name: 'Community Education',
        description: 'Educational workshops and resources.',
        status: 'active',
        org: orgId
      }
    ];

    for (const service of sampleServices) {
      await seedRecord(services, service);
    }

    console.log('Sample services ready.');

    // Create events with registered attendees
    const sampleEvents = [
      {
        _id: seedId('event-1'),
        org: orgId,
        name: 'Community Food Drive',
        services: [sampleServices[0]._id],
        date: new Date(Date.now() + 7 * 86400000),
        address: { city: 'Houston', zip: '77001' },
        description: 'Food distribution for local families.',
        attendees: [
          sampleClients[0]._id,
          sampleClients[1]._id
        ]
      },
      {
        _id: seedId('event-2'),
        org: orgId,
        name: 'Career Readiness Workshop',
        services: [
          sampleServices[1]._id,
          sampleServices[2]._id
        ],
        date: new Date(Date.now() + 14 * 86400000),
        address: { city: 'Richmond', zip: '77469' },
        description: 'Resume and interview preparation.',
        attendees: [sampleClients[2]._id]
      }
    ];

    for (const event of sampleEvents) {
      await seedRecord(events, event);
    }

    console.log('Sample events and registrations ready.');

    // Print initialization summary
    console.log('\nDatabase initialization successful!');
    console.log('-----------------------------------');
    console.log('Organizations:', await orgs.countDocuments({ _id: orgId }));
    console.log('Users:', await users.countDocuments({ org: orgId }));
    console.log('Clients:', await clients.countDocuments({ orgs: orgId }));
    console.log('Services:', await services.countDocuments({ org: orgId }));
    console.log('Events:', await events.countDocuments({ org: orgId }));
    console.log('-----------------------------------');
    console.log('Demo accounts are ready for login.');

  } catch (error) {
    console.error('Database initialization failed:', error.name);
    if (error.message.startsWith('Missing environment variables') ||
        error.message.startsWith('ORG_ID') ||
        error.message.startsWith('Demo usernames')) {
      console.error(error.message);
    }
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

initializeDatabase();
