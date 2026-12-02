import test from 'node:test';
import assert from 'node:assert/strict';
import { FLIGHT_SCHEDULES, UMRAH_PACKAGES } from '../data/pilgrimageData';
import {
  buildQuotationReceiptData,
  calculateCustomPackagePricing,
  calculatePackageTotal,
  calculateSeatSurcharge,
  extractVerificationPin,
  filterFlights,
  filterUmrahPackages,
  formatPaymentMethodLabel,
  formatPaymentStatusLabel,
  formatPkr,
  generateBookingReference,
  normalizeAgentId,
  validateChatMessage,
  validateInquiryForm,
  validateNewsletterEmail,
  validatePaymentSubmission,
  validatePilgrimAuthForm,
} from './pilgrimageLogic';

test('formatPkr formats currency cleanly with thousands separators', () => {
  assert.equal(formatPkr(485000), 'PKR 485,000');
  assert.equal(formatPkr(0), 'PKR 0');
  assert.equal(formatPkr(-250), 'PKR 0');
});

test('calculatePackageTotal scales correctly by sharing tier including 5-Bed sharing and traveler count', () => {
  const winterEco = UMRAH_PACKAGES[0];
  assert.equal(winterEco.id, 'winter-economy-food');

  const sharingForFour = calculatePackageTotal(winterEco, 4, 'sharing');
  assert.equal(sharingForFour.perPersonPkr, 255000);
  assert.equal(sharingForFour.totalPkr, 255000 * 4);
  assert.equal(sharingForFour.travelersCount, 4);

  const twinForThree = calculatePackageTotal(winterEco, 3, 'twin');
  assert.equal(twinForThree.perPersonPkr, winterEco.basePriceTwinPkr);
  assert.equal(twinForThree.totalPkr, winterEco.basePriceTwinPkr * 3);
  assert.equal(twinForThree.travelersCount, 3);

  const clamped = calculatePackageTotal(winterEco, 0, 'quad');
  assert.equal(clamped.travelersCount, 1);
  assert.equal(clamped.totalPkr, winterEco.basePriceQuadPkr);
});

test('filterUmrahPackages filters by tier, hub, maxPricePkr and sorts by price or proximity', () => {
  const executiveOnly = filterUmrahPackages(UMRAH_PACKAGES, {
    tier: 'executive',
    departureHub: 'KHI',
    sortBy: 'proximity',
  });
  assert.equal(executiveOnly.length, 2);
  assert.equal(executiveOnly[0].id, 'royal-executive');

  const budgetCapped = filterUmrahPackages(UMRAH_PACKAGES, {
    tier: 'all',
    departureHub: 'ALL',
    maxPricePkr: 370000,
    sortBy: 'price-asc',
  });
  assert.equal(budgetCapped.length, 4);
  assert.equal(budgetCapped[0].id, 'economy-star');
});

test('filterFlights narrows routes by departure hub, destination, airline, tripMode and cabinClass', () => {
  const khiDirectMed = filterFlights(FLIGHT_SCHEDULES, {
    departureHub: 'KHI',
    destination: 'MED',
    airline: 'ALL',
  });
  assert.equal(khiDirectMed.length, 1);
  assert.equal(khiDirectMed[0].flightNo, 'SV 707');

  const piaOnly = filterFlights(FLIGHT_SCHEDULES, {
    departureHub: 'ALL',
    destination: 'ALL',
    airline: 'PIA',
  });
  assert.equal(piaOnly.length, 2);
  assert.equal(piaOnly[0].flightNo, 'PK 731');

  const roundTripExcludesOneWayOnly = filterFlights(FLIGHT_SCHEDULES, {
    departureHub: 'KHI',
    destination: 'JED',
    airline: 'flyadeal',
    tripMode: 'round-trip',
  });
  assert.equal(roundTripExcludesOneWayOnly.length, 0);

  const oneWayIncludesFlyadeal = filterFlights(FLIGHT_SCHEDULES, {
    departureHub: 'KHI',
    destination: 'JED',
    airline: 'flyadeal',
    tripMode: 'one-way',
  });
  assert.equal(oneWayIncludesFlyadeal.length, 1);
});

test('calculateCustomPackagePricing computes duration, meals, transport, and seat surcharges', () => {
  const est = calculateCustomPackagePricing({
    makkahNights: 8,
    madinahNights: 6,
    hotelTier: 'economy-shuttle',
    sharing: 'sharing',
    mealPlan: 'two-meals-buffet',
    transportType: 'shared-coach',
    includeTaifZiyarat: true,
    includeBadrZiyarat: true,
    includeFlight: true,
    flightBaseFarePkr: 152000,
    travelers: 2,
    seatSurchargeTotalPkr: 9000,
  });
  assert.equal(est.totalDays, 15);
  assert.equal(est.mealsTotalPerPerson, 3200 * 14);
  assert.equal(est.ziyaratPerPerson, 5500 + 6500 + 5000);
  assert.equal(est.totalPkr, est.perPersonPkr * 2 + 9000);
});

test('calculateSeatSurcharge adds PKR 4,500 only for extra-legroom rows 1-4', () => {
  assert.equal(calculateSeatSurcharge(['1A', '4F', '7C']), 9000);
  assert.equal(calculateSeatSurcharge(['6B', '9D']), 0);
  assert.equal(calculateSeatSurcharge([]), 0);
});

test('normalizeAgentId and extractVerificationPin normalize identifiers safely', () => {
  assert.equal(
    normalizeAgentId('ChalMadinaTravelAndTours@Gmail.COM '),
    'chalmadinatravelandtours_gmail_com'
  );
  assert.equal(extractVerificationPin('0312-2123279'), '3279');
  assert.equal(extractVerificationPin('abc'), '3279');
});

test('validateNewsletterEmail rejects malformed emails and accepts valid ones', () => {
  assert.equal(validateNewsletterEmail('').valid, false);
  assert.equal(validateNewsletterEmail('invalid-email').valid, false);
  assert.equal(validateNewsletterEmail('pilgrim@karachi.pk').valid, true);
});

test('validateInquiryForm returns field errors when invalid and passes when valid', () => {
  const invalid = validateInquiryForm({
    fullName: 'A',
    phone: '123',
    email: 'bad',
    category: 'umrah-executive',
    departureHub: 'KHI',
    departureDate: '',
    travelers: 0,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.departureDate);
  assert.ok(invalid.errors.travelers);

  const valid = validateInquiryForm({
    fullName: 'Tariq Mahmood',
    phone: '+92 300 1234567',
    email: 'tariq@example.com',
    category: 'umrah-executive',
    departureHub: 'KHI',
    departureDate: '2026-12-23',
    travelers: 2,
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('generateBookingReference formats deterministic booking codes', () => {
  assert.equal(generateBookingReference('UMR', 12345), 'CM-UMR-12345');
  assert.equal(generateBookingReference('HAJ', 42), 'CM-HAJ-00042');
  assert.equal(generateBookingReference('CUS', 7), 'CM-CUS-00007');
});

test('validatePilgrimAuthForm validates login and registration fields', () => {
  const badLogin = validatePilgrimAuthForm({
    mode: 'login',
    email: 'nope',
    password: '123',
  });
  assert.equal(badLogin.valid, false);
  assert.ok(badLogin.errors.email);
  assert.ok(badLogin.errors.password);

  const goodRegister = validatePilgrimAuthForm({
    mode: 'register',
    fullName: 'Ayesha Khan',
    phone: '+92 300 5551234',
    email: 'ayesha@karachi.pk',
    password: 'secret123',
  });
  assert.equal(goodRegister.valid, true);
});

test('validateChatMessage enforces non-empty bounded messages', () => {
  assert.equal(validateChatMessage('   ').valid, false);
  assert.equal(validateChatMessage('a'.repeat(1600)).valid, false);
  const ok = validateChatMessage('  Compare 5-star Umrah packages  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.trimmed, 'Compare 5-star Umrah packages');
});

test('buildQuotationReceiptData structures itemized thermal voucher totals accurately', () => {
  const pkg = UMRAH_PACKAGES[0];
  const receipt = buildQuotationReceiptData(pkg, 3, 'twin', {
    customerName: 'Bilal Ahmed',
    referenceCode: 'CM-UMR-90125',
    departureDate: '2026-12-23',
  });
  assert.equal(receipt.referenceCode, 'CM-UMR-90125');
  assert.equal(receipt.customerName, 'Bilal Ahmed');
  assert.equal(receipt.totalLabel, 'TOTAL (3 PAX)');
  assert.equal(receipt.totalAmount, formatPkr(pkg.basePriceTwinPkr * 3));
  assert.ok(receipt.items.some((i) => i.label === 'Makkah Stay' && i.value === pkg.makkahHotel));
});

test('validatePaymentSubmission checks wallet sufficiency, TID reference, and limits', () => {
  assert.equal(
    validatePaymentSubmission({
      method: 'wallet',
      amountPkr: 150000,
      walletBalancePkr: 100000,
    }).valid,
    false
  );
  assert.equal(
    validatePaymentSubmission({
      method: 'wallet',
      amountPkr: 150000,
      walletBalancePkr: 200000,
    }).valid,
    true
  );
  assert.equal(
    validatePaymentSubmission({
      method: 'raast_bank',
      amountPkr: 50000,
      transactionRef: '12',
    }).valid,
    false
  );
  assert.equal(
    validatePaymentSubmission({
      method: 'jazzcash',
      amountPkr: 50000,
      transactionRef: 'TID-8849201',
    }).valid,
    true
  );
  assert.equal(formatPaymentMethodLabel('raast_bank'), 'Raast / Meezan Bank IBAN');
  assert.equal(formatPaymentStatusLabel('pending_verification'), 'Pending Verification');
});

