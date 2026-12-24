import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getAllDistricts,
  getAllDivisions,
  getAllThanas,
  getAllUpazilas,
} from 'bangladesh-geo-data';
import {
  resolveOrderLocation,
  resolveOrderLocationDetailed,
} from '../src/config/delivery.js';

test('resolves Dhaka -> Kishoreganj -> Austagram (dataset spelling: Astagram)', () => {
  for (const spelling of ['Austagram', 'Astagram', ' austagram ']) {
    const location = resolveOrderLocation('Dhaka', 'Kishoreganj', spelling);
    assert.ok(location, `expected "${spelling}" to resolve`);
    assert.equal(location.division, 'Dhaka');
    assert.equal(location.district, 'Kishoreganj');
    assert.equal(location.deliveryArea, 'outside-dhaka');
  }
});

test('casing and surrounding whitespace are ignored', () => {
  const location = resolveOrderLocation('  dHaKa ', 'KISHOREGANJ', ' AuStAgRaM ');
  assert.ok(location);
  assert.equal(location.district, 'Kishoreganj');
});

test('inside Dhaka applies only to DNCC/DSCC thanas in Dhaka district', () => {
  assert.equal(
    resolveOrderLocation('Dhaka', 'Dhaka', 'Dhanmondi')?.deliveryArea,
    'inside-dhaka',
  );
  assert.equal(
    resolveOrderLocation('Dhaka', 'Dhaka', 'Savar')?.deliveryArea,
    'outside-dhaka',
  );
  assert.equal(
    resolveOrderLocation('Khulna', 'Khulna', 'Khalishpur')?.deliveryArea,
    'outside-dhaka',
  );
});

test('returns field-specific errors instead of an opaque mismatch', () => {
  const wrongDivision = resolveOrderLocationDetailed(
    'Sylhet',
    'Kishoreganj',
    'Austagram',
  );
  assert.ok('error' in wrongDivision);
  assert.equal(wrongDivision.error.field, 'district');
  assert.match(wrongDivision.error.message, /does not belong to Division "Sylhet"/);

  const unknownUpazila = resolveOrderLocationDetailed(
    'Dhaka',
    'Kishoreganj',
    'Not A Real Place',
  );
  assert.ok('error' in unknownUpazila);
  assert.equal(unknownUpazila.error.field, 'upazila');
});

test('every upazila and thana in the dataset resolves within its division and district', () => {
  const divisionById = new Map(getAllDivisions().map((division) => [division.id, division]));
  const failures: string[] = [];
  let checked = 0;

  for (const district of getAllDistricts()) {
    const division = divisionById.get(district.divisionId);
    assert.ok(division, `missing division for ${district.name}`);

    const areas = [
      ...getAllUpazilas()
        .filter((upazila) => upazila.districtId === district.id)
        .map((upazila) => ['upazila', upazila.name] as const),
      ...getAllThanas()
        .filter((thana) => thana.districtId === district.id)
        .map((thana) => ['thana', thana.name] as const),
    ];

    for (const [kind, name] of areas) {
      checked += 1;
      if (!resolveOrderLocation(division.name, district.name, name)) {
        failures.push(`${kind}: ${division.name} > ${district.name} > ${name}`);
      }
    }
  }

  assert.ok(checked > 1000, `expected the full dataset, checked ${checked}`);
  assert.deepEqual(failures, []);
});
