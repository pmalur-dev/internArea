const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const CommentSchema = new Schema({
  authorEmail: { type: String, required: true },
  authorName: { type: String },
  text: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const ReportSchema = new Schema({
  reporterEmail: { type: String, required: true },
  reason: { type: String, default: 'Inappropriate content' },
  createdAt: { type: Date, default: Date.now }
});

const PostSchema = new Schema({
  title: { type: String, default: '' },
  content: { type: String, required: true },
  author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  authorProfile: {
    name: { type: String },
    username: { type: String },
    email: { type: String },
    photo: { type: String }
  },
  friendCountAtPosting: { type: Number, default: 0 },
  mediaType: { type: String, enum: ['text', 'photo', 'video'], default: 'text' },
  mediaUrl: { type: String, default: '' },
  mediaHash: { type: String, default: '' },
  privacy: { type: String, enum: ['public', 'friends', 'private'], default: 'public' },
  hashtags: [{ type: String }],
  mentions: [{ type: String }],
  likes: [{ type: String }],
  likesCount: { type: Number, default: 0 },
  comments: [CommentSchema],
  commentsCount: { type: Number, default: 0 },
  shares: { type: Number, default: 0 },
  sharedBy: [{ type: String }],
  saves: [{ type: String }],
  reports: [ReportSchema],
  viewCount: { type: Number, default: 0 },
  editedAt: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('Post', PostSchema);
