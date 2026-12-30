const User = require('../../models/User');
const { isDatabaseConnected } = require('../../config/database');
const memoryStore = require('../fallback/memoryStore');
const { notFound, AppError } = require('../../utils/errors');
const { encrypt } = require('../../utils/crypto');

const env = require('../../config/env');

const toPublicUser = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  avatar: u.avatar || '',
  followedPlatforms: u.followedPlatforms,
  autoSync: u.autoSync,
  handles: {
    codeforces: u.handles?.codeforces || '',
    leetcode: u.handles?.leetcode || '',
    codechef: u.handles?.codechef || '',
  },
  calendar: {
    connected: Boolean(u.calendar?.connected),
    reauthRequired: Boolean(u.calendar?.reauthRequired),
    persistent: Boolean(u.calendar?.hasRefreshToken || u.calendar?.encryptedRefreshToken),
    tokenExpiresAt: u.calendar?.accessTokenExpiresAt ? new Date(u.calendar.accessTokenExpiresAt).toISOString() : null,
    oauthRedirectConfigured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  },
});

async function findByIdOrNull(id) {
  if (!isDatabaseConnected()) return memoryStore.getUserById(id);
  return User.findById(id);
}

async function getById(id) {
  const user = await findByIdOrNull(id);
  if (!user) throw notFound('User not found');
  return user;
}

const getByIdWithCalendarToken = (id) => {
  if (!isDatabaseConnected()) return Promise.resolve(memoryStore.getUserById(id));
  return User.findById(id).select('+calendar.encryptedRefreshToken +calendar.encryptedAccessToken');
};

async function findOrCreateFirebaseUser(profile) {
  if (!isDatabaseConnected()) return memoryStore.findOrCreateUser(profile);
  const email = String(profile.email).toLowerCase().trim();
  const attempt = async () => {
    let user = await User.findOne({ googleId: profile.sub });
    if (user) {
      user.name = profile.name || user.name;
      user.avatar = profile.picture || user.avatar;
      user.email = email;
      await user.save();
      return user;
    }
    const clash = await User.findOne({ email });
    if (clash) throw new AppError(409, 'ACCOUNT_CONFLICT', 'This email is already linked to a different Google account.');
    return User.create({ googleId: profile.sub, email, name: profile.name || email.split('@')[0], avatar: profile.picture || '' });
  };
  try { return await attempt(); } catch (err) {
    if (err?.code === 11000) return attempt();
    throw err;
  }
}

async function updatePreferences(userId, { platforms, autoSync }) {
  if (!isDatabaseConnected()) {
    const user = memoryStore.updateUserPreferences(userId, { platforms, autoSync });
    if (!user) throw notFound('User not found');
    return user;
  }
  const $set = {};
  if (platforms !== undefined) $set.followedPlatforms = platforms;
  if (autoSync !== undefined) $set.autoSync = autoSync;
  const user = await User.findByIdAndUpdate(userId, { $set }, { new: true, runValidators: true });
  if (!user) throw notFound('User not found');
  return user;
}

async function saveCalendarConnection(userId, { refreshToken, accessToken, accessTokenExpiresAt, scopes }) {
  if (!isDatabaseConnected()) {
    const user = memoryStore.saveCalendarConnection(userId, { refreshToken, accessToken, accessTokenExpiresAt, scopes });
    if (!user) throw notFound('User not found');
    return user;
  }
  const $set = {
    'calendar.connected': true,
    'calendar.reauthRequired': false,
    'calendar.connectedAt': new Date(),
    'calendar.scopes': scopes,
  };
  if (refreshToken) {
    $set['calendar.encryptedRefreshToken'] = encrypt(refreshToken);
    $set['calendar.hasRefreshToken'] = true;
  }
  if (accessToken) {
    $set['calendar.encryptedAccessToken'] = encrypt(accessToken);
    $set['calendar.accessTokenExpiresAt'] = accessTokenExpiresAt || new Date(Date.now() + 55 * 60 * 1000);
  }
  return User.findByIdAndUpdate(userId, { $set }, { new: true });
}

async function disconnectCalendar(userId) {
  if (!isDatabaseConnected()) {
    const user = memoryStore.disconnectCalendar(userId);
    if (!user) throw notFound('User not found');
    return user;
  }
  const user = await User.findByIdAndUpdate(
    userId,
    {
      $set: {
        'calendar.connected': false,
        'calendar.reauthRequired': false,
        'calendar.hasRefreshToken': false,
        'calendar.scopes': [],
        'calendar.connectedAt': null,
        'calendar.accessTokenExpiresAt': null,
      },
      $unset: {
        'calendar.encryptedRefreshToken': '',
        'calendar.encryptedAccessToken': '',
      },
    },
    { new: true }
  );
  if (!user) throw notFound('User not found');
  return user;
}

async function updateHandles(userId, handles) {
  if (!isDatabaseConnected()) {
    const user = memoryStore.updateUserHandles(userId, handles);
    if (!user) throw notFound('User not found');
    return user;
  }
  const $set = {};
  if (handles.codeforces !== undefined) $set['handles.codeforces'] = String(handles.codeforces).trim();
  if (handles.leetcode !== undefined) $set['handles.leetcode'] = String(handles.leetcode).trim();
  if (handles.codechef !== undefined) $set['handles.codechef'] = String(handles.codechef).trim();
  const user = await User.findByIdAndUpdate(userId, { $set }, { new: true, runValidators: true });
  if (!user) throw notFound('User not found');
  return user;
}

module.exports = {
  toPublicUser,
  findByIdOrNull,
  getById,
  getByIdWithCalendarToken,
  findOrCreateFirebaseUser,
  updatePreferences,
  updateHandles,
  saveCalendarConnection,
  disconnectCalendar,
};
