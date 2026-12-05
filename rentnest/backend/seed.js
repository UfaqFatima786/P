/* Demo data. WARNING: this clears Users, Properties, Inquiries, Visits, Assignments, Favorites, Reviews, Notifications. */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Property = require('./models/Property');
const Inquiry = require('./models/Inquiry');
const VisitRequest = require('./models/VisitRequest');
const Assignment = require('./models/Assignment');
const Favorite = require('./models/Favorite');
const Review = require('./models/Review');
const Notification = require('./models/Notification');

const img = (id, n) => ({
  url: `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`,
  fileId: `seed-${n}`,
});

(async () => {
  await connectDB();
  await Promise.all([
    User.deleteMany({}),
    Property.deleteMany({}),
    Inquiry.deleteMany({}),
    VisitRequest.deleteMany({}),
    Assignment.deleteMany({}),
    Favorite.deleteMany({}),
    Review.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  const admin = await User.create({
    name: 'Portal Admin',
    email: process.env.SEED_ADMIN_EMAIL || 'admin@rentnest.com',
    password: process.env.SEED_ADMIN_PASSWORD || 'Admin@123',
    role: 'admin',
    phone: '0300-0000000',
  });
  const owner = await User.create({ name: 'Olivia Owner', email: 'owner@rentnest.com', password: 'Owner@123', role: 'owner', phone: '0301-1111111' });
  const agent = await User.create({ name: 'Ahmed Agent', email: 'agent@rentnest.com', password: 'Agent@123', role: 'agent', phone: '0302-2222222' });
  const tenant = await User.create({ name: 'Tania Tenant', email: 'tenant@rentnest.com', password: 'Tenant@123', role: 'tenant', phone: '0303-3333333' });

  const base = { owner: owner._id, reviewedBy: admin._id };
  const [p1, p2, p3, p4, p5] = await Property.create([
    {
      ...base, title: 'Bright 2-Bed Apartment near the Park', propertyType: 'Apartment', rent: 45000,
      location: 'Gulshan-e-Iqbal, Karachi', lat: 24.9215, lng: 67.0925, bedrooms: 2, bathrooms: 2, area: 1100,
      description: 'Sunny second-floor apartment with a spacious lounge, modern kitchen and a balcony overlooking the park. Walking distance to shops and schools.',
      amenities: ['Parking', 'Generator backup', '24/7 Security', 'Balcony'],
      images: [img('photo-1560448204-e02f11c3d0e2', 1), img('photo-1502672260266-1c1ef2d93688', 2)],
      status: 'Approved', availability: 'Available',
    },
    {
      ...base, title: 'Family House with Garden', propertyType: 'House', rent: 120000,
      location: 'DHA Phase 6, Lahore', lat: 31.4697, lng: 74.4093, bedrooms: 4, bathrooms: 4, area: 2800,
      description: 'Beautiful 4-bedroom family home with a private lawn, servant quarter and double-height lounge. Quiet street, close to markets.',
      amenities: ['Garden', 'Parking', 'Servant quarter', 'Central AC'],
      images: [img('photo-1568605114967-8130f3a36994', 3), img('photo-1512917774080-9991f1c4c750', 4)],
      status: 'Approved', availability: 'Available',
    },
    {
      ...base, title: 'Cosy Studio in the City Centre', propertyType: 'Studio', rent: 28000,
      location: 'F-7 Markaz, Islamabad', lat: 33.7215, lng: 73.0551, bedrooms: 1, bathrooms: 1, area: 520,
      description: 'Furnished studio ideal for a single professional. Fibre internet ready, steps from cafes and public transport.',
      amenities: ['Furnished', 'Internet ready', 'Lift'],
      images: [img('photo-1522708323590-d24dbb6b0267', 5)],
      status: 'Approved', availability: 'Rented',
    },
    {
      ...base, title: 'Modern Villa with Pool', propertyType: 'Villa', rent: 250000,
      location: 'Bahria Town, Rawalpindi', lat: 33.5222, lng: 73.1118, bedrooms: 5, bathrooms: 5, area: 4500,
      description: 'Luxury villa with a private pool, home theatre and landscaped garden. Gated community with 24/7 security.',
      amenities: ['Swimming pool', 'Home theatre', 'Garden', 'Gated community'],
      images: [img('photo-1512917774080-9991f1c4c750', 6)],
      status: 'Pending', availability: 'Available',
    },
    {
      ...base, title: 'Compact Room for Students', propertyType: 'Room', rent: 15000,
      location: 'Johar Town, Lahore', lat: 31.4697, lng: 74.2728, bedrooms: 1, bathrooms: 1, area: 200,
      description: 'Clean, affordable room close to universities. Utilities included.',
      amenities: ['Utilities included', 'Wi-Fi'],
      images: [img('photo-1502672260266-1c1ef2d93688', 7)],
      status: 'Rejected', availability: 'Available', reviewNote: 'Please add clearer photos of the room.',
    },
  ]);

  p1.assignedAgent = agent._id;
  await p1.save();
  await Assignment.create({ property: p1._id, agent: agent._id, assignedBy: owner._id });

  await Inquiry.create({ property: p1._id, tenant: tenant._id, message: 'Is the rent negotiable for a 2 year lease?' });

  const nextWeek = new Date();
  nextWeek.setUTCDate(nextWeek.getUTCDate() + 7);
  nextWeek.setUTCHours(0, 0, 0, 0);
  await VisitRequest.create({
    property: p1._id, tenant: tenant._id, preferredDate: nextWeek, preferredTime: '16:00',
    message: 'Would love to see the apartment after work.',
  });

  // A completed visit + review so the rating / review feature has something to show.
  const lastWeek = new Date();
  lastWeek.setUTCDate(lastWeek.getUTCDate() - 7);
  lastWeek.setUTCHours(0, 0, 0, 0);
  const doneVisit = await VisitRequest.create({
    property: p2._id, tenant: tenant._id, preferredDate: lastWeek, preferredTime: '11:30',
    message: 'Family viewing.', status: 'Completed', reviewedBy: owner._id,
  });
  await Review.create({
    property: p2._id, tenant: tenant._id, visit: doneVisit._id, rating: 5,
    comment: 'Spacious house, lovely garden and the owner was very helpful during the visit.',
  });
  p2.ratingAvg = 5;
  p2.ratingCount = 1;
  await p2.save();

  await Favorite.create({ user: tenant._id, property: p2._id });

  console.log('\nSeed complete. Demo logins:');
  console.log(`  Admin  : ${admin.email} / ${process.env.SEED_ADMIN_PASSWORD || 'Admin@123'}`);
  console.log('  Owner  : owner@rentnest.com / Owner@123');
  console.log('  Agent  : agent@rentnest.com / Agent@123');
  console.log('  Tenant : tenant@rentnest.com / Tenant@123\n');
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
