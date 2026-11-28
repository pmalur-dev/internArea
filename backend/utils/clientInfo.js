const axios = require('axios');

function parseUserAgent(uaString = '', clientHints = {}) {
  const ua = uaString || '';

  // 1. Browser name and version
  let browser = 'Unknown Browser';
  let browserVersion = '';

  if (/Edg\/([\d.]+)/i.test(ua)) {
    browser = 'Microsoft Edge';
    browserVersion = ua.match(/Edg\/([\d.]+)/i)?.[1] || '';
  } else if (/OPR\/([\d.]+)/i.test(ua) || /Opera\/([\d.]+)/i.test(ua)) {
    browser = 'Opera';
    browserVersion = (ua.match(/OPR\/([\d.]+)/i) || ua.match(/Opera\/([\d.]+)/i))?.[1] || '';
  } else if (/Chrome\/([\d.]+)/i.test(ua) && !/Chromium/i.test(ua)) {
    browser = 'Google Chrome';
    browserVersion = ua.match(/Chrome\/([\d.]+)/i)?.[1] || '';
  } else if (/Firefox\/([\d.]+)/i.test(ua)) {
    browser = 'Mozilla Firefox';
    browserVersion = ua.match(/Firefox\/([\d.]+)/i)?.[1] || '';
  } else if (/Version\/([\d.]+).*Safari/i.test(ua)) {
    browser = 'Apple Safari';
    browserVersion = ua.match(/Version\/([\d.]+)/i)?.[1] || '';
  } else if (/curl\/([\d.]+)/i.test(ua)) {
    browser = 'cURL';
    browserVersion = ua.match(/curl\/([\d.]+)/i)?.[1] || '';
  }

  // 2. Operating System
  let os = 'Unknown OS';
  if (/Windows NT 10\.0/i.test(ua)) os = 'Windows 10/11';
  else if (/Windows NT 6\.\d/i.test(ua)) os = 'Windows';
  else if (/Android ([\d.]+)/i.test(ua)) os = `Android ${ua.match(/Android ([\d.]+)/i)?.[1] || ''}`.trim();
  else if (/iPhone OS ([\d_]+)/i.test(ua)) os = `iOS ${ua.match(/iPhone OS ([\d_]+)/i)?.[1]?.replace(/_/g, '.') || ''}`.trim();
  else if (/iPad; CPU OS ([\d_]+)/i.test(ua)) os = `iPadOS ${ua.match(/iPad; CPU OS ([\d_]+)/i)?.[1]?.replace(/_/g, '.') || ''}`.trim();
  else if (/Mac OS X ([\d_]+)/i.test(ua)) os = `macOS ${ua.match(/Mac OS X ([\d_]+)/i)?.[1]?.replace(/_/g, '.') || ''}`.trim();
  else if (/CrOS/i.test(ua)) os = 'ChromeOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  // 3. Device Type (desktop, laptop, tablet, or mobile) & Device Model
  let deviceType = 'desktop';
  let deviceModel = 'Desktop PC';

  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) {
    deviceType = 'tablet';
    deviceModel = /iPad/i.test(ua) ? 'Apple iPad' : (ua.match(/;\s*([^;)]+)\s+Build/i)?.[1]?.trim() || 'Android Tablet');
  } else if (/Mobile|iPhone|iPod|Android.*Mobile|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    deviceType = 'mobile';
    if (/iPhone/i.test(ua)) deviceModel = 'Apple iPhone';
    else {
      const androidModel = ua.match(/;\s*([^;)]+)\s+Build/i)?.[1]?.trim();
      deviceModel = androidModel || 'Mobile Phone';
    }
  } else if (clientHints?.isLaptop || (/Macintosh|CrOS/i.test(ua) && clientHints?.screenWidth && clientHints.screenWidth <= 1536)) {
    deviceType = 'laptop';
    deviceModel = /Macintosh/i.test(ua) ? 'MacBook / Mac' : 'Laptop';
  } else if (/Macintosh/i.test(ua)) {
    deviceType = 'laptop';
    deviceModel = 'Apple Mac';
  }

  if (clientHints?.deviceModel) {
    deviceModel = clientHints.deviceModel;
  }

  return {
    userAgent: ua,
    browser,
    browserVersion,
    os,
    deviceType,
    deviceModel,
    isChrome: browser === 'Google Chrome',
    isMobile: deviceType === 'mobile'
  };
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const headerIp = req.body?.publicIp || req.headers['x-public-ip'];
  let ip = headerIp || (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') || req.socket?.remoteAddress || req.ip || '127.0.0.1';
  if (ip.startsWith('::ffff:')) ip = ip.replace('::ffff:', '');
  if (ip === '::1') ip = '127.0.0.1';
  return ip;
}

async function resolveGeoLocation(ip) {
  if (!ip || ip === '127.0.0.1' || ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.16.')) {
    return 'Local Network (IST)';
  }
  try {
    const res = await axios.get(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,city,regionName,country`, {
      timeout: 1500
    });
    if (res.data?.status === 'success') {
      return [res.data.city, res.data.regionName, res.data.country].filter(Boolean).join(', ');
    }
  } catch (e) {
    // Fallback gracefully on network interruption
  }
  return 'Approximate Location Unavailable';
}

function getIstTimeInfo() {
  const now = new Date();
  const istEpoch = new Date(now.getTime() + 5.5 * 3600000);
  const hours = istEpoch.getUTCHours();
  const minutes = istEpoch.getUTCMinutes();
  const totalMinutes = hours * 60 + minutes;
  const period = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  const formatted = `${String(h12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;

  // Mobile login allowed strictly between 10:00 AM (600) and 1:00 PM (780) IST
  return {
    hours,
    minutes,
    totalMinutes,
    formatted,
    isMobileWindowAllowed: totalMinutes >= 600 && totalMinutes <= 780
  };
}

async function extractClientContext(req) {
  const ua = req.body?.customUserAgent || req.headers['user-agent'] || '';
  const parsed = parseUserAgent(ua, req.body?.clientHints || {});
  const ip = getClientIp(req);
  const geoLocation = await resolveGeoLocation(ip);
  return {
    ...parsed,
    ip,
    geoLocation
  };
}

module.exports = {
  parseUserAgent,
  getClientIp,
  resolveGeoLocation,
  getIstTimeInfo,
  extractClientContext
};
