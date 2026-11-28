import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { selectuser } from '@/Feature/Userslice';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function PublicSpace() {
  const user = useSelector(selectuser);
  const userEmail = (user?.email || 'student@internarea.com').toLowerCase();
  const userName = user?.name || userEmail.split('@')[0];

  const [posts, setPosts] = useState<any[]>([]);
  const [quota, setQuota] = useState<any>(null);
  const [filter, setFilter] = useState<'all' | 'friends' | 'trending' | 'saved'>('all');
  const [hashtagFilter, setHashtagFilter] = useState('');
  const [communityUsers, setCommunityUsers] = useState<any[]>([]);
  const [friendsData, setFriendsData] = useState<any>({ friends: [], pendingIncoming: [], pendingOutgoing: [] });
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifs, setShowNotifs] = useState(false);

  const [content, setContent] = useState('');
  const [mediaType, setMediaType] = useState<'text' | 'photo' | 'video'>('text');
  const [mediaUrl, setMediaUrl] = useState('');
  const [privacy, setPrivacy] = useState<'public' | 'friends' | 'private'>('public');
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');
  const [postSuccess, setPostSuccess] = useState('');

  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentText, setCommentText] = useState<Record<string, string>>({});
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');

  const loadAll = async () => {
    try {
      const [feedRes, quotaRes, usersRes, friendListRes, notifRes] = await Promise.all([
        axios.get(`${API}/public?email=${encodeURIComponent(userEmail)}&filter=${filter}&hashtag=${encodeURIComponent(hashtagFilter)}`),
        axios.get(`${API}/public/quota?email=${encodeURIComponent(userEmail)}`),
        axios.get(`${API}/friend/users?email=${encodeURIComponent(userEmail)}`),
        axios.get(`${API}/friend/list?email=${encodeURIComponent(userEmail)}`),
        axios.get(`${API}/public/notifications/list?email=${encodeURIComponent(userEmail)}`)
      ]);
      setPosts(feedRes.data || []);
      setQuota(quotaRes.data);
      setCommunityUsers(usersRes.data || []);
      setFriendsData(friendListRes.data || { friends: [], pendingIncoming: [], pendingOutgoing: [] });
      setNotifications(notifRes.data?.notifications || []);
      setUnreadCount(notifRes.data?.unreadCount || 0);
    } catch (err) {
      console.error('Failed to load Public Space data', err);
    }
  };

  useEffect(() => {
    loadAll();
  }, [userEmail, filter, hashtagFilter]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'photo' | 'video') => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setPostError('File must be smaller than 10MB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setMediaType(type);
      setMediaUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setPostError('');
    setPostSuccess('');
    setPosting(true);
    try {
      await axios.post(`${API}/public`, {
        email: userEmail,
        name: userName,
        photo: user?.photo || '',
        content,
        mediaType,
        mediaUrl,
        privacy
      });
      setContent('');
      setMediaUrl('');
      setMediaType('text');
      setPostSuccess('Post published.');
      loadAll();
    } catch (err: any) {
      setPostError(err.response?.data?.error || 'Could not publish post.');
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (postId: string) => {
    await axios.post(`${API}/public/${postId}/like`, { email: userEmail, name: userName });
    await axios.post(`${API}/public/${postId}/view`).catch(() => {});
    loadAll();
  };

  const handleComment = async (postId: string) => {
    const text = (commentText[postId] || '').trim();
    if (!text) return;
    try {
      await axios.post(`${API}/public/${postId}/comment`, { email: userEmail, name: userName, text });
      setCommentText({ ...commentText, [postId]: '' });
      setOpenComments({ ...openComments, [postId]: true });
      loadAll();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to comment');
    }
  };

  const handleShare = async (postId: string) => {
    await axios.post(`${API}/public/${postId}/share`, { email: userEmail, name: userName });
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(`${window.location.origin}/public#${postId}`).catch(() => {});
    }
    alert('Post shared!');
    loadAll();
  };

  const handleSave = async (postId: string) => {
    await axios.post(`${API}/public/${postId}/save`, { email: userEmail });
    loadAll();
  };

  const handleReport = async (postId: string) => {
    const reason = prompt('Reason for reporting:', 'Inappropriate or spam content');
    if (!reason) return;
    try {
      const res = await axios.post(`${API}/public/${postId}/report`, { email: userEmail, reason });
      alert(res.data.message);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Could not report post');
    }
  };

  const handleSaveEdit = async (postId: string) => {
    try {
      await axios.put(`${API}/public/${postId}`, { email: userEmail, content: editContent });
      setEditingPostId(null);
      loadAll();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Could not edit post');
    }
  };

  const handleDelete = async (postId: string) => {
    if (!confirm('Delete this post?')) return;
    try {
      await axios.delete(`${API}/public/${postId}?email=${encodeURIComponent(userEmail)}`);
      loadAll();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Could not delete post');
    }
  };

  const handleSendFriendRequest = async (recipientEmail: string) => {
    try {
      await axios.post(`${API}/friend/request`, { email: userEmail, senderName: userName, recipientEmail });
      loadAll();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to send request');
    }
  };

  const handleAcceptRequest = async (requestId: string) => {
    await axios.post(`${API}/friend/accept`, { email: userEmail, requestId });
    loadAll();
  };

  const handleRejectRequest = async (requestId: string) => {
    await axios.post(`${API}/friend/reject`, { requestId });
    loadAll();
  };

  const handleFollowToggle = async (targetEmail: string) => {
    await axios.post(`${API}/friend/follow`, { email: userEmail, targetEmail });
    loadAll();
  };

  const handleMarkNotificationsRead = async () => {
    await axios.put(`${API}/public/notifications/read`, { email: userEmail });
    loadAll();
  };

  const renderPostContent = (text: string) => {
    return text.split(/(\s+)/).map((part, idx) => {
      if (part.startsWith('#') && part.length > 1) {
        return (
          <button
            key={idx}
            type="button"
            onClick={() => setHashtagFilter(part.slice(1).toLowerCase())}
            className="text-blue-600 hover:underline font-medium"
          >
            {part}
          </button>
        );
      }
      if (part.startsWith('@') && part.length > 1) {
        return (
          <span key={idx} className="text-blue-700 font-medium">
            {part}
          </span>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  return (
    <>
      <Head>
        <title>Public Space | InternArea</title>
      </Head>

      <div className="max-w-6xl mx-auto px-3 sm:px-4 py-5 sm:py-8 text-gray-900 font-sans">
        {/* Simple Page Header */}
        <div className="border-b border-gray-200 pb-4 mb-6 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Public Space</h1>
            <p className="text-xs sm:text-sm text-gray-600 mt-0.5">Share posts, photos, and videos with the student community.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
            <div className="bg-gray-100 border border-gray-200 rounded px-3 py-1.5 text-gray-800">
              Friends: <strong>{quota?.friendCount ?? 0}</strong> | Daily Limit: <strong>{quota?.dailyLimit ?? 0}</strong> | Left Today: <strong>{quota?.remainingToday ?? 0}</strong>
            </div>

            <div className="relative">
              <button
                onClick={() => setShowNotifs(!showNotifs)}
                className="px-3 py-1.5 bg-white border border-gray-300 rounded font-medium hover:bg-gray-50"
              >
                Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
              </button>

              {showNotifs && (
                <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-[min(18rem,calc(100vw-2rem))] bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-3 text-xs">
                  <div className="flex justify-between items-center pb-2 mb-2 border-b border-gray-200">
                    <span className="font-bold">Notifications</span>
                    <button onClick={handleMarkNotificationsRead} className="text-blue-600 hover:underline">Mark all read</button>
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="text-gray-500">No notifications yet.</p>
                    ) : (
                      notifications.map((n: any) => (
                        <div key={n._id} className={`p-2 rounded border ${n.read ? 'border-gray-100' : 'bg-blue-50 border-blue-100'}`}>
                          <div>{n.message}</div>
                          <div className="text-[11px] text-gray-400 mt-0.5">{new Date(n.createdAt).toLocaleString()}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* MAIN COLUMN */}
          <div className="lg:col-span-2 space-y-5">
            {/* Simple Create Post Form */}
            <div className="bg-white border border-gray-200 rounded-lg p-5">
              <h2 className="text-base font-bold text-gray-900 mb-3">Create a Post</h2>
              {quota && quota.friendCount === 0 && (
                <p className="mb-3 p-2.5 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800">
                  You currently have 0 friends and cannot create posts yet. Accept or add a friend on the right panel first.
                </p>
              )}
              {postError && <p className="mb-3 p-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-700">{postError}</p>}
              {postSuccess && <p className="mb-3 p-2.5 bg-green-50 border border-green-200 rounded text-xs text-green-800">{postSuccess}</p>}

              <form onSubmit={handleCreatePost} className="space-y-3">
                <textarea
                  rows={3}
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  placeholder="Write something... (Use @username to mention and #hashtags)"
                  className="w-full p-2.5 border border-gray-300 rounded text-sm focus:outline-none focus:border-blue-500"
                />

                {mediaType !== 'text' && (
                  <div className="p-3 bg-gray-50 border border-gray-200 rounded space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="font-semibold capitalize">{mediaType} upload</span>
                      <button type="button" onClick={() => { setMediaType('text'); setMediaUrl(''); }} className="text-red-600 hover:underline">Remove</button>
                    </div>
                    <input type="file" accept={mediaType === 'photo' ? 'image/*' : 'video/*'} onChange={e => handleFileUpload(e, mediaType)} />
                    <input
                      type="text"
                      value={mediaUrl}
                      onChange={e => setMediaUrl(e.target.value)}
                      placeholder={`Or paste ${mediaType} URL`}
                      className="w-full px-2.5 py-1.5 border border-gray-300 rounded bg-white"
                    />
                  </div>
                )}

                <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                  <div className="flex items-center space-x-2">
                    <button type="button" onClick={() => setMediaType('photo')} className="px-3 py-1.5 border border-gray-300 rounded hover:bg-gray-50">
                      + Photo
                    </button>
                    <button type="button" onClick={() => setMediaType('video')} className="px-3 py-1.5 border border-gray-300 rounded hover:bg-gray-50">
                      + Video
                    </button>
                    <select value={privacy} onChange={e => setPrivacy(e.target.value as any)} className="border border-gray-300 rounded px-2 py-1.5 bg-white">
                      <option value="public">Public</option>
                      <option value="friends">Friends Only</option>
                      <option value="private">Private</option>
                    </select>
                  </div>

                  <button type="submit" disabled={posting} className="bg-blue-600 text-white font-semibold px-4 py-2 rounded hover:bg-blue-700">
                    {posting ? 'Posting...' : 'Publish'}
                  </button>
                </div>
              </form>
            </div>

            {/* Simple Feed Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'All (Friends First)' },
                  { id: 'friends', label: 'Friends' },
                  { id: 'trending', label: 'Trending' },
                  { id: 'saved', label: 'Saved' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setFilter(tab.id as any)}
                    className={`px-3 py-1.5 rounded border ${filter === tab.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              {hashtagFilter && (
                <button onClick={() => setHashtagFilter('')} className="text-blue-600 hover:underline">
                  Filter: #{hashtagFilter} (Clear)
                </button>
              )}
            </div>

            {/* Feed Posts */}
            {posts.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-lg p-6 text-center text-sm text-gray-500">
                No posts available yet.
              </div>
            ) : (
              <div className="space-y-4">
                {posts.map((post: any) => {
                  const isOwner = (post.authorProfile?.email || '').toLowerCase() === userEmail;
                  const liked = (post.likes || []).includes(userEmail);
                  const saved = (post.saves || []).includes(userEmail);

                  return (
                    <div key={post._id} id={post._id} className="bg-white border border-gray-200 rounded-lg p-5">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <div className="text-sm font-bold text-gray-900">
                            {post.authorProfile?.name || 'User'} <span className="font-normal text-xs text-gray-500">@{post.authorProfile?.username}</span>
                          </div>
                          <div className="text-xs text-gray-500">
                            {new Date(post.createdAt).toLocaleString()} • {post.friendCountAtPosting ?? 0} friends • {post.privacy} {post.editedAt ? '• edited' : ''}
                          </div>
                        </div>

                        {isOwner && (
                          <div className="flex space-x-2 text-xs">
                            <button onClick={() => { setEditingPostId(post._id); setEditContent(post.content); }} className="text-blue-600 hover:underline">Edit</button>
                            <button onClick={() => handleDelete(post._id)} className="text-red-600 hover:underline">Delete</button>
                          </div>
                        )}
                      </div>

                      {editingPostId === post._id ? (
                        <div className="space-y-2 mb-3">
                          <textarea rows={2} value={editContent} onChange={e => setEditContent(e.target.value)} className="w-full p-2 border border-gray-300 rounded text-sm" />
                          <div className="flex space-x-2 text-xs">
                            <button onClick={() => handleSaveEdit(post._id)} className="bg-blue-600 text-white px-3 py-1 rounded">Save</button>
                            <button onClick={() => setEditingPostId(null)} className="border border-gray-300 px-3 py-1 rounded">Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-sm text-gray-800 whitespace-pre-wrap mb-3">{renderPostContent(post.content)}</div>
                      )}

                      {post.mediaType === 'photo' && post.mediaUrl && (
                        <img src={post.mediaUrl} alt="Attachment" className="w-full max-h-80 object-cover rounded border border-gray-200 mb-3" />
                      )}
                      {post.mediaType === 'video' && post.mediaUrl && (
                        <video src={post.mediaUrl} controls className="w-full max-h-80 rounded border border-gray-200 mb-3" />
                      )}

                      <div className="text-xs text-gray-500 border-t border-b border-gray-100 py-1.5 mb-2 flex justify-between">
                        <span>{post.likesCount || 0} Likes • {post.commentsCount || 0} Comments • {post.shares || 0} Shares</span>
                        <span>{post.viewCount || 0} Views</span>
                      </div>

                      <div className="flex flex-wrap gap-3 text-xs text-gray-700 font-medium">
                        <button onClick={() => handleLike(post._id)} className={liked ? 'text-blue-600 font-bold' : 'hover:underline'}>
                          {liked ? 'Liked' : 'Like'}
                        </button>
                        <button onClick={() => setOpenComments({ ...openComments, [post._id]: !openComments[post._id] })} className="hover:underline">
                          Comment
                        </button>
                        <button onClick={() => handleShare(post._id)} className="hover:underline">Share</button>
                        <button onClick={() => handleSave(post._id)} className={saved ? 'text-blue-600 font-bold' : 'hover:underline'}>
                          {saved ? 'Saved' : 'Save'}
                        </button>
                        <button onClick={() => handleReport(post._id)} className="text-red-600 hover:underline">Report</button>
                      </div>

                      {openComments[post._id] && (
                        <div className="mt-3 pt-3 border-t border-gray-100 space-y-2 text-xs">
                          <div className="flex space-x-2">
                            <input
                              type="text"
                              value={commentText[post._id] || ''}
                              onChange={e => setCommentText({ ...commentText, [post._id]: e.target.value })}
                              placeholder="Write a comment..."
                              className="flex-1 px-2.5 py-1.5 border border-gray-300 rounded"
                            />
                            <button onClick={() => handleComment(post._id)} className="bg-blue-600 text-white px-3 py-1.5 rounded font-semibold">Reply</button>
                          </div>
                          {(post.comments || []).map((c: any, idx: number) => (
                            <div key={idx} className="bg-gray-50 p-2 rounded">
                              <strong>{c.authorName || c.authorEmail}:</strong> {c.text}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT SIDEBAR: SIMPLE FRIENDS & RULES */}
          <div className="space-y-5">
            <div className="bg-white border border-gray-200 rounded-lg p-4 text-xs space-y-1 text-gray-700">
              <h3 className="font-bold text-sm text-gray-900 mb-2">Posting Limits by Friends</h3>
              <div>• 0 Friends: Cannot post</div>
              <div>• 1 Friend: 1 post/day</div>
              <div>• 2–5 Friends: 2 posts/day</div>
              <div>• 6–10 Friends: 5 posts/day</div>
              <div>• Over 10 Friends: Unlimited</div>
            </div>

            {friendsData.pendingIncoming?.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-lg p-4 text-xs">
                <h3 className="font-bold text-sm text-gray-900 mb-2">Friend Requests</h3>
                <div className="space-y-2">
                  {friendsData.pendingIncoming.map((req: any) => (
                    <div key={req._id} className="flex flex-wrap justify-between items-center gap-2 p-2 bg-gray-50 rounded">
                      <span>{req.requester?.name || req.requesterEmail}</span>
                      <div className="space-x-1">
                        <button onClick={() => handleAcceptRequest(req._id)} className="bg-blue-600 text-white px-2 py-1 rounded">Accept</button>
                        <button onClick={() => handleRejectRequest(req._id)} className="border border-gray-300 px-2 py-1 rounded">Reject</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white border border-gray-200 rounded-lg p-4 text-xs">
              <h3 className="font-bold text-sm text-gray-900 mb-3">Community Users</h3>
              <div className="space-y-2.5">
                {communityUsers.map((u: any) => (
                  <div key={u._id} className="flex flex-wrap justify-between items-center gap-2 border-b border-gray-100 pb-2 last:border-0 last:pb-0">
                    <div>
                      <div className="font-semibold text-gray-900">{u.name}</div>
                      <div className="text-gray-500">@{u.username}</div>
                    </div>
                    <div className="flex space-x-1.5">
                      <button onClick={() => handleFollowToggle(u.email)} className="border border-gray-300 px-2 py-1 rounded">
                        {u.isFollowing ? 'Following' : 'Follow'}
                      </button>
                      {u.friendStatus === 'accepted' ? (
                        <span className="text-green-700 font-semibold px-2 py-1">Friend</span>
                      ) : u.friendStatus === 'pending_sent' ? (
                        <span className="text-gray-500 px-2 py-1">Sent</span>
                      ) : u.friendStatus === 'pending_received' ? (
                        <button onClick={() => handleAcceptRequest(u.requestId)} className="bg-blue-600 text-white px-2 py-1 rounded">Accept</button>
                      ) : (
                        <button onClick={() => handleSendFriendRequest(u.email)} className="bg-blue-600 text-white px-2 py-1 rounded">Add</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
