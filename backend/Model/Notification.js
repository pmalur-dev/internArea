const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const NotificationSchema = new Schema({
  recipientEmail: { type: String, required: true, index: true },
  senderEmail: { type: String },
  senderName: { type: String },
  type: {
    type: String,
    enum: ['like', 'comment', 'share', 'friend_request', 'friend_accept', 'mention', 'follow'],
    required: true
  },
  postId: { type: Schema.Types.ObjectId, ref: 'Post' },
  message: { type: String, required: true },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Notification', NotificationSchema);
