const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const { clients } = require('../models/models');

(async () => {
  await mongoose.connect(process.env.MONGO_URL);
  await clients.updateOne(
    { _id: 'bbbbbbbbbbbbbbbbbbbbbbbb' },
    {
      $setOnInsert: {
        firstName: 'Other',
        lastName: 'OrgClient',
        phoneNumber: { primary: '7135550999' },
        address: { city: 'Houston' },
        orgs: ['aaaaaaaaaaaaaaaaaaaaaaaa']
      }
    },
    { upsert: true }
  );
  console.log('Other-organization client ready');
  await mongoose.disconnect();
})();
