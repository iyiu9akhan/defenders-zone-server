import {
  getAllCityCorporations,
  getAllDistricts,
  getAllDivisions,
  getAllThanas,
  getAllUpazilas,
} from 'bangladesh-geo-data';
import type { District, Division, Thana, Upazila } from 'bangladesh-geo-data';

// Fixed home delivery charges in BDT. The server is the source of truth.
// Keep in sync with the client file config/site.ts.
export const DELIVERY_CHARGE = {
  'inside-dhaka': 70,
  'outside-dhaka': 120,
} as const;

export type DeliveryArea = keyof typeof DELIVERY_CHARGE;

// Complete Bangladesh administrative data (8 divisions, 64 districts,
// 495 upazilas, 639 thanas and 12 city corporations) from bangladesh-geo-data.
const DIVISIONS = getAllDivisions();
const DISTRICTS = getAllDistricts();
const UPAZILAS = getAllUpazilas();
const THANAS = getAllThanas();
const CITY_CORPORATIONS = getAllCityCorporations();

const UPAZILA_BY_ID = new Map(UPAZILAS.map((upazila) => [upazila.id, upazila]));
const CITY_CORPORATION_BY_ID = new Map(
  CITY_CORPORATIONS.map((cityCorporation) => [cityCorporation.id, cityCorporation]),
);

// Dhaka City Corporation short names. Only thanas assigned to DNCC or DSCC
// are "inside Dhaka"; every other thana in Dhaka district is outside.
const DHAKA_CITY_CORPORATIONS = new Set(['DNCC', 'DSCC']);

export type DivisionName =
  | 'Barishal'
  | 'Chattogram'
  | 'Dhaka'
  | 'Khulna'
  | 'Mymensingh'
  | 'Rajshahi'
  | 'Rangpur'
  | 'Sylhet';

// Kept for backwards compatibility with the previous delivery module.
// The values come from the full administrative dataset above.
export const DISTRICTS_BY_DIVISION = Object.fromEntries(
  DIVISIONS.map((division) => [
    division.name,
    DISTRICTS.filter((district) => district.divisionId === division.id).map(
      (district) => district.name,
    ),
  ]),
) as unknown as Record<DivisionName, readonly string[]>;

// Lowercase and remove punctuation/spaces so "Cox's Bazar", "Coxs Bazar" and
// "cox’s  bazar" compare equal. Bangla characters are preserved.
function normalizeLocation(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09FF]/g, '');
}

// Alternative spellings that are common in Bangladesh location datasets.
// The key is the normalized canonical name from bangladesh-geo-data.
const EXTRA_ALIASES: Record<string, readonly string[]> = {
  astagram: ['austagram'],
  barishal: ['barisal'],
  bogra: ['bogura'],
  chapainawabganj: ['nawabganj'],
  chattogram: ['chittagong'],
  cumilla: ['comilla'],
  jessore: ['jashore'],
  jhalokathi: ['jhalokati', 'jhalakathi'],
  joypurhat: ['jaipurhat'],
  khagrachhari: ['khagrachari'],
  lakshmipur: ['laxmipur'],
  moulvibazar: ['maulvibazar'],
  netrokona: ['netrakona'],
  kadamtoli: ['kadamtali'],
  chawkbazar: ['chowkbazar'],
};

// Words that datasets often append to a thana/upazila name.
const NAME_SUFFIXES = [
  'metropolitan',
  'municipality',
  'corporation',
  'upazila',
  'thana',
  'model',
  'sadar',
  'city',
  'metro',
] as const;

const DIRECTION_WORDS = ['north', 'south', 'east', 'west', 'central'] as const;

// Flattened [canonical, alias] pairs so aliases also work inside compound
// names, e.g. "Jashore Sadar" -> "Jessore Sadar" and "Barisal Sadar" -> "Barishal Sadar".
const ALIAS_PAIRS = Object.entries(EXTRA_ALIASES).flatMap(([canonical, aliases]) =>
  aliases.map((alias) => [canonical, normalizeLocation(alias)] as const),
);

function addAliasVariants(key: string, aliases: Set<string>): void {
  for (const [canonical, alias] of ALIAS_PAIRS) {
    if (key.includes(canonical)) {
      aliases.add(key.split(canonical).join(alias));
    }
    if (key.includes(alias)) {
      aliases.add(key.split(alias).join(canonical));
    }
  }
}

// Build the keys used to match a location name. The primary key is the exact
// normalized name; aliases cover common variants such as "Mirpur" for
// "Mirpur Model", "Uttara" for "Uttara East" and "Jashore" for "Jessore".
function buildNameKeys(name: string): { primary: string; aliases: string[] } {
  const primary = normalizeLocation(name);
  const aliases = new Set<string>();

  let withoutSuffix = primary;
  for (const suffix of NAME_SUFFIXES) {
    if (withoutSuffix.endsWith(suffix) && withoutSuffix.length > suffix.length) {
      withoutSuffix = withoutSuffix.slice(0, -suffix.length);
      aliases.add(withoutSuffix);
    }
  }

  for (const key of [primary, ...aliases]) {
    for (const direction of DIRECTION_WORDS) {
      if (key.startsWith(direction) && key.length > direction.length) {
        aliases.add(key.slice(direction.length));
      }
      if (key.endsWith(direction) && key.length > direction.length) {
        aliases.add(key.slice(0, -direction.length));
      }
    }
  }

  for (const key of [primary, ...aliases]) {
    addAliasVariants(key, aliases);
  }

  aliases.delete(primary);
  return { primary, aliases: [...aliases] };
}

interface LocationEntry<T> {
  item: T;
  primary: Set<string>;
  aliases: Set<string>;
}

function buildEntries<T>(
  items: readonly T[],
  getId: (item: T) => string,
  getName: (item: T) => string,
  getBanglaName?: (item: T) => string,
): LocationEntry<T>[] {
  return items.map((item) => {
    const { primary, aliases } = buildNameKeys(getName(item));
    const primaryKeys = new Set([primary, normalizeLocation(getId(item))]);
    const banglaName = getBanglaName?.(item);
    if (banglaName) {
      primaryKeys.add(normalizeLocation(banglaName));
    }

    const aliasKeys = new Set(aliases);
    for (const alias of EXTRA_ALIASES[primary] ?? []) {
      aliasKeys.add(normalizeLocation(alias));
    }
    for (const key of primaryKeys) {
      aliasKeys.delete(key);
    }

    return { item, primary: primaryKeys, aliases: aliasKeys };
  });
}

const DIVISION_ENTRIES = buildEntries(
  DIVISIONS,
  (division) => division.id,
  (division) => division.name,
  (division) => division.nameBn,
);

const DISTRICT_ENTRIES = buildEntries(
  DISTRICTS,
  (district) => district.id,
  (district) => district.name,
  (district) => district.nameBn,
);

const UPAZILA_ENTRIES = buildEntries(
  UPAZILAS,
  (upazila) => upazila.id,
  (upazila) => upazila.name,
  (upazila) => upazila.nameBn,
);

const THANA_ENTRIES = buildEntries(
  THANAS,
  (thana) => thana.id,
  (thana) => thana.name,
  (thana) => thana.nameBn,
);

// Find exactly one entity by id/name/Bangla name/alias inside an optional scope.
function findUnique<T>(
  entries: readonly LocationEntry<T>[],
  input: string,
  inScope?: (item: T) => boolean,
): T | null {
  const key = normalizeLocation(input);
  if (!key) return null;

  const scoped = inScope ? entries.filter((entry) => inScope(entry.item)) : entries;

  const exact = scoped.filter((entry) => entry.primary.has(key));
  if (exact.length === 1) return exact[0].item;
  if (exact.length > 1) return null;

  const alias = scoped.filter((entry) => entry.aliases.has(key));
  return alias.length === 1 ? alias[0].item : null;
}

// Choose a thana when an alias matches more than one entry (for example
// "Uttara" matching Uttara East and Uttara West). Ambiguity is only accepted
// when every candidate has the same city-corporation assignment, so the
// delivery area can never change based on which candidate is picked.
function pickThana(candidates: readonly Thana[]): Thana | null {
  const unique = [...new Map(candidates.map((thana) => [thana.id, thana])).values()];
  if (unique.length === 0) return null;
  if (unique.length === 1) return unique[0];

  const cityCorporationIds = new Set(
    unique.map((thana) => thana.cityCorpId ?? 'none'),
  );
  return cityCorporationIds.size === 1 ? unique[0] : null;
}

// Resolve an Upazila/Thana within a district. Thanas are checked first
// because they include rural, sub-district and metropolitan entries.
function resolveThana(district: District, input: string): Thana | null {
  const key = normalizeLocation(input);
  if (!key) return null;

  const scopedThanas = THANA_ENTRIES.filter(
    (entry) => entry.item.districtId === district.id,
  );

  const exactThana = pickThana(
    scopedThanas
      .filter((entry) => entry.primary.has(key))
      .map((entry) => entry.item),
  );
  if (exactThana) return exactThana;

  const aliasThana = pickThana(
    scopedThanas
      .filter((entry) => entry.aliases.has(key))
      .map((entry) => entry.item),
  );
  if (aliasThana) return aliasThana;

  // Also accept an upazila id/name and use its rural thana when possible.
  const upazila = findUnique(
    UPAZILA_ENTRIES,
    input,
    (item) => item.districtId === district.id,
  );
  if (!upazila) return null;

  const thanas = THANAS.filter(
    (thana) =>
      thana.districtId === district.id && thana.upazilaId === upazila.id,
  );
  return (
    thanas.find(
      (thana) =>
        normalizeLocation(thana.name) === normalizeLocation(upazila.name),
    ) ??
    thanas[0] ??
    null
  );
}

// Only DNCC/DSCC thanas in Dhaka district are Inside Dhaka. All other
// districts (including Gazipur, Narayanganj and Chattogram) are Outside.
function detectDeliveryArea(district: District, thana: Thana): DeliveryArea {
  if (normalizeLocation(district.name) !== 'dhaka') {
    return 'outside-dhaka';
  }

  const cityCorporation = thana.cityCorpId
    ? CITY_CORPORATION_BY_ID.get(thana.cityCorpId)
    : undefined;

  return cityCorporation && DHAKA_CITY_CORPORATIONS.has(cityCorporation.shortName)
    ? 'inside-dhaka'
    : 'outside-dhaka';
}

export interface ResolvedOrderLocation {
  division: string;
  district: string;
  upazila: string;
  thana: string;
  deliveryArea: DeliveryArea;
}

export type LocationField = 'division' | 'district' | 'upazila';

export interface LocationValidationError {
  field: LocationField;
  message: string;
}

export type OrderLocationResult =
  | { location: ResolvedOrderLocation }
  | { error: LocationValidationError };

// Validate a full Division -> District -> Upazila/Thana combination and
// return either canonical names plus the independently detected delivery area,
// or a field-specific validation error that the API can show to the customer.
export function resolveOrderLocationDetailed(
  divisionInput: string,
  districtInput: string,
  upazilaInput: string,
): OrderLocationResult {
  const divisionValue = divisionInput.trim();
  if (!divisionValue) {
    return { error: { field: 'division', message: 'Division is required' } };
  }

  const division: Division | null = findUnique(DIVISION_ENTRIES, divisionValue);
  if (!division) {
    return {
      error: {
        field: 'division',
        message: `Division "${divisionValue}" is not recognized`,
      },
    };
  }

  const districtValue = districtInput.trim();
  if (!districtValue) {
    return { error: { field: 'district', message: 'District is required' } };
  }

  const district: District | null = findUnique(
    DISTRICT_ENTRIES,
    districtValue,
    (item) => item.divisionId === division.id,
  );
  if (!district) {
    // Look the district up without the division scope so we can tell the
    // customer whether it is unknown or simply belongs to another division.
    const districtAnywhere = findUnique(DISTRICT_ENTRIES, districtValue);
    return {
      error: {
        field: 'district',
        message: districtAnywhere
          ? `District "${districtAnywhere.name}" does not belong to Division "${division.name}"`
          : `District "${districtValue}" is not recognized`,
      },
    };
  }

  const upazilaValue = upazilaInput.trim();
  if (!upazilaValue) {
    return { error: { field: 'upazila', message: 'Upazila / Thana is required' } };
  }

  const thana = resolveThana(district, upazilaValue);
  if (!thana) {
    return {
      error: {
        field: 'upazila',
        message: `Upazila / Thana "${upazilaValue}" is not a valid Upazila or Thana of District "${district.name}"`,
      },
    };
  }

  const upazila: Upazila | null = thana.upazilaId
    ? UPAZILA_BY_ID.get(thana.upazilaId) ?? null
    : null;

  return {
    location: {
      division: division.name,
      district: district.name,
      upazila: upazila?.name ?? thana.name,
      thana: thana.name,
      deliveryArea: detectDeliveryArea(district, thana),
    },
  };
}

// Backwards-compatible helper: returns null for missing, unknown or
// mismatched locations. New callers should use resolveOrderLocationDetailed
// when they need to explain which field failed.
export function resolveOrderLocation(
  divisionInput: string,
  districtInput: string,
  upazilaInput: string,
): ResolvedOrderLocation | null {
  const result = resolveOrderLocationDetailed(divisionInput, districtInput, upazilaInput);
  return 'location' in result ? result.location : null;
}

// Backwards-compatible helper for callers that only need the delivery area.
// `city` is the district and `area` is the upazila/thana.
export function resolveDeliveryArea(
  division: string,
  city: string,
  area: string,
): DeliveryArea | null {
  return resolveOrderLocation(division, city, area)?.deliveryArea ?? null;
}
