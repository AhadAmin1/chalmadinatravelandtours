/**
 * Computes live Gregorian & Hijri (Umm al-Qura) dates dynamically from `new Date()`.
 * Never hardcodes any year.
 */
const getDualCalendarDate = (dateInput = new Date()) => {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);

  const gregorianFormatter = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

  const hijriFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const hijriParts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).formatToParts(date);

  const partMap = {};
  for (const part of hijriParts) {
    partMap[part.type] = part.value;
  }

  return {
    iso: date.toISOString(),
    gregorian: {
      formatted: gregorianFormatter.format(date),
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
    },
    hijri: {
      formatted: hijriFormatter.format(date),
      year: Number(partMap.year) || null,
      month: Number(partMap.month) || null,
      day: Number(partMap.day) || null,
      calendar: 'islamic-umalqura',
    },
  };
};

module.exports = { getDualCalendarDate };
