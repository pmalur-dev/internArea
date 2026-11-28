require('dotenv').config();
const mongoose = require('mongoose');
const database = process.env.DATABASE_URL || 'mongodb://localhost:27017/internarea';

module.exports.connect = async () => {
  if (!database) {
    console.error('DATABASE_URL not set in environment');
    return;
  }
  try {
    await mongoose.connect(database, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('Database is connected');
  } catch (err) {
    console.error('Database connection error:', err.message);
  }
};