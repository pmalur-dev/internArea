// auth middleware
const jwt = require('jsonwebtoken');
require('dotenv').config();
const User = require('../Model/User');

const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.sendStatus(401);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id);
    if (!user) return res.sendStatus(401);
    req.user = user;
    next();
  } catch (err) {
    console.error(err);
    return res.sendStatus(403);
  }
};

module.exports = authMiddleware;
