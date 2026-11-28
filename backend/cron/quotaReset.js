const cron = require('node-cron');
const User = require('../Model/User');

// Runs at 00:00 on the 1st day of every month (IST)
cron.schedule('0 0 1 * *', async () => {
  try {
    console.log('Running monthly quota reset');
    const users = await User.find();
    for (const user of users) {
      let quota;
      switch (user.subscriptionStatus) {
        case 'free':
          quota = 1; // 1 per month
          break;
        case 'bronze':
          quota = 3;
          break;
        case 'silver':
          quota = 5;
          break;
        case 'gold':
          quota = 1000; // unlimited for our purposes
          break;
        default:
          quota = 1;
      }
      user.applicationQuota = quota;
      user.quotaResetDate = new Date();
      await user.save();
    }
    console.log('Monthly quota reset completed');
  } catch (err) {
    console.error('Error during quota reset:', err);
  }
});

module.exports = {}; // nothing to export; just executing the schedule when required