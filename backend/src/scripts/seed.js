const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Trip = require('../models/Trip');

const DEMO_EMAIL = 'demo@yatrabuddy.in';
const DEMO_PASSWORD = 'DemoPassword123';

const SAMPLE_TRIPS = [
  {
    title: 'Weekend in Hampi',
    destination: 'Hampi, Karnataka',
    startDate: new Date('2026-12-26'),
    endDate: new Date('2026-12-28'),
    budgetINR: 9000,
    tags: ['heritage', 'budget', 'history'],
    generationSource: 'manual',
    days: [
      {
        dayNumber: 1,
        summary: 'Arrival & Virupaksha Bazaar Trail',
        activities: [
          {
            timeSlot: '08:30 AM',
            title: 'Arrive at Hospet & Auto to Hampi',
            location: 'Hosapete Junction',
            mode: 'road',
            estimatedCostINR: 450,
            notes: 'Shared auto or KSRTC bus is cheaper than private cab',
          },
          {
            timeSlot: '11:00 AM',
            title: 'Virupaksha Temple & Hemakuta Hill',
            location: 'Hampi Bazaar',
            mode: 'walk',
            estimatedCostINR: 200,
            notes: 'Dress modestly; carry socks for hot stone floors',
          },
          {
            timeSlot: '05:30 PM',
            title: 'Sunset Hike at Matanga Hill',
            location: 'Matanga Hill',
            mode: 'walk',
            estimatedCostINR: 0,
            notes: 'Carry a flashlight for the walk down',
          },
        ],
      },
      {
        dayNumber: 2,
        summary: 'Royal Enclosure & Vittala Complex',
        activities: [
          {
            timeSlot: '08:00 AM',
            title: 'Vittala Temple & Stone Chariot',
            location: 'Vittala Complex',
            mode: 'road',
            estimatedCostINR: 900,
            notes: 'Entry ticket + electric buggy ride',
          },
          {
            timeSlot: '01:00 PM',
            title: 'South Indian Thali Lunch',
            location: 'Mango Tree Restaurant',
            mode: 'walk',
            estimatedCostINR: 450,
            notes: 'Good river-facing seating before afternoon heat',
          },
          {
            timeSlot: '03:30 PM',
            title: 'Lotus Mahal & Elephant Stables',
            location: 'Royal Enclosure',
            mode: 'road',
            estimatedCostINR: 600,
            notes: 'Included on the same ASI ticket if visiting same day',
          },
        ],
      },
      {
        dayNumber: 3,
        summary: 'Hippie Island & Return',
        activities: [
          {
            timeSlot: '07:30 AM',
            title: 'Coracle Ride & Sanapur Lake',
            location: 'Tungabhadra River',
            mode: 'transit',
            estimatedCostINR: 750,
            notes: 'Agree on ride price before boarding',
          },
          {
            timeSlot: '02:00 PM',
            title: 'Local Homestay Checkout & Train to Home',
            location: 'Hosapete Junction',
            mode: 'rail',
            estimatedCostINR: 2800,
            notes: 'Includes 2 nights budget homestay + return sleeper/3A',
          },
        ],
      },
    ],
  },
  {
    title: 'Jaipur Heritage Loop',
    destination: 'Jaipur, Rajasthan',
    startDate: new Date('2027-01-16'),
    endDate: new Date('2027-01-17'),
    budgetINR: 7500,
    tags: ['heritage', 'food', 'weekend'],
    generationSource: 'ai',
    days: [
      {
        dayNumber: 1,
        summary: 'Forts & Old City Classics',
        activities: [
          {
            timeSlot: '08:30 AM',
            title: 'Amber Fort & Sheesh Mahal',
            location: 'Devisinghpura, Amer',
            mode: 'road',
            estimatedCostINR: 1000,
            notes: 'Composite ticket covers multiple monuments for 2 days',
          },
          {
            timeSlot: '01:00 PM',
            title: 'Dal Baati Churma Lunch',
            location: 'MI Road',
            mode: 'road',
            estimatedCostINR: 650,
            notes: 'Try Rawat for kachori on the way back',
          },
          {
            timeSlot: '04:00 PM',
            title: 'Hawa Mahal & Jantar Mantar',
            location: 'Badi Choupad',
            mode: 'walk',
            estimatedCostINR: 400,
            notes: 'Walkable loop inside the Pink City lanes',
          },
          {
            timeSlot: '07:00 PM',
            title: 'Nahargarh Sunset Viewpoint & Boutique Stay',
            location: 'Nahargarh / Bani Park',
            mode: 'road',
            estimatedCostINR: 3800,
            notes: 'Includes 1 night stay + evening cab',
          },
        ],
      },
      {
        dayNumber: 2,
        summary: 'Markets & Departure',
        activities: [
          {
            timeSlot: '09:30 AM',
            title: 'City Palace Courtyard Tour',
            location: 'Tulsi Marg',
            mode: 'transit',
            estimatedCostINR: 800,
            notes: 'Go early to beat tour bus crowds',
          },
          {
            timeSlot: '01:30 PM',
            title: 'Johari Bazaar Shopping & Lassi',
            location: 'Johari Bazaar',
            mode: 'walk',
            estimatedCostINR: 1450,
            notes: 'Budget slightly pushed over by souvenirs',
          },
        ],
      },
    ],
  },
];

async function seed() {
  try {
    await connectDB();

    let user = await User.findOne({ email: DEMO_EMAIL });
    if (!user) {
      const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
      user = await User.create({
        name: 'Demo Traveler',
        email: DEMO_EMAIL,
        passwordHash,
      });
      console.log(`Created demo user: ${DEMO_EMAIL}`);
    } else {
      console.log(`Demo user already exists: ${DEMO_EMAIL}`);
    }

    let created = 0;
    let skipped = 0;

    for (const tripData of SAMPLE_TRIPS) {
      const existing = await Trip.findOne({ userId: user._id, title: tripData.title }).lean();
      if (existing) {
        skipped += 1;
        continue;
      }

      await Trip.create({ ...tripData, userId: user._id });
      created += 1;
    }

    console.log(`Seed complete: ${created} trip(s) created, ${skipped} skipped.`);
    console.log(`Demo login -> Email: ${DEMO_EMAIL} | Password: ${DEMO_PASSWORD}`);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();