const sanitizeHtml = require('sanitize-html');

/**
 * Strips all unsafe HTML tags from user-submitted strings while preserving plain text.
 * Rich-text admin fields can opt into a strict allowlist when `allowBasicFormatting` is true.
 */
const sanitizeText = (value, { allowBasicFormatting = false } = {}) => {
  if (typeof value !== 'string') return value;

  const options = allowBasicFormatting
    ? {
        allowedTags: ['b', 'strong', 'i', 'em', 'p', 'br', 'ul', 'ol', 'li'],
        allowedAttributes: {},
        disallowedTagsMode: 'discard',
      }
    : {
        allowedTags: [],
        allowedAttributes: {},
        disallowedTagsMode: 'discard',
      };

  return sanitizeHtml(value, options).trim();
};

/**
 * Recursively sanitizes string properties on plain objects and arrays.
 */
const sanitizeDeep = (input, richKeys = new Set(['description', 'aboutText', 'mission', 'vision', 'answer'])) => {
  if (typeof input === 'string') {
    return sanitizeText(input);
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeDeep(item, richKeys));
  }
  if (input && typeof input === 'object' && !(input instanceof Date)) {
    const out = {};
    for (const [key, val] of Object.entries(input)) {
      if (key.startsWith('$')) continue; // Defense-in-depth against Mongo operator injection
      if (typeof val === 'string') {
        out[key] = sanitizeText(val, { allowBasicFormatting: richKeys.has(key) });
      } else {
        out[key] = sanitizeDeep(val, richKeys);
      }
    }
    return out;
  }
  return input;
};

/**
 * Rejects unsafe URL schemes such as javascript: or data: while permitting relative paths and http(s).
 */
const isSafeUrl = (url) => {
  if (!url || typeof url !== 'string') return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * Neutralizes spreadsheet CSV formula injection (=, +, -, @, tab, CR).
 */
const escapeCsvCell = (value) => {
  const str = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
};

module.exports = { sanitizeText, sanitizeDeep, isSafeUrl, escapeCsvCell };
