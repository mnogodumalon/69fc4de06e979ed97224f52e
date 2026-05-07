// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Veranstaltungsorte {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    name?: string;
    adresse?: string;
    kapazitaet?: number;
    typ?: LookupValue;
    foto?: string;
    notizen?: string;
  };
}

export interface Buchungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    titel?: string;
    veranstaltungsort?: string; // applookup -> URL zu 'Veranstaltungsorte' Record
    kuenstler?: string; // applookup -> URL zu 'UnknownApp' Record
    datum?: string; // Format: YYYY-MM-DD oder ISO String
    uhrzeit?: string; // Format: YYYY-MM-DD oder ISO String
    status?: LookupValue;
    bemerkungen?: string;
  };
}

export const APP_IDS = {
  VERANSTALTUNGSORTE: '69fc4d410ab6479fb3d368d8',
  BUCHUNGEN: '69fc4d8f158587dc076a9447',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'veranstaltungsorte': {
    typ: [{ key: "indoor", label: "Indoor" }, { key: "outdoor", label: "Outdoor" }, { key: "hybrid", label: "Hybrid" }, { key: "online", label: "Online" }],
  },
  'buchungen': {
    status: [{ key: "geplant", label: "Geplant" }, { key: "bestaetigt", label: "Bestätigt" }, { key: "abgesagt", label: "Abgesagt" }, { key: "fakturiert", label: "Fakturiert" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'veranstaltungsorte': {
    'name': 'string/text',
    'adresse': 'string/textarea',
    'kapazitaet': 'number',
    'typ': 'lookup/select',
    'foto': 'file',
    'notizen': 'string/textarea',
  },
  'buchungen': {
    'titel': 'string/text',
    'veranstaltungsort': 'applookup/select',
    'kuenstler': 'applookup/select',
    'datum': 'date/date',
    'uhrzeit': 'date/datetimeminute',
    'status': 'lookup/select',
    'bemerkungen': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateVeranstaltungsorte = StripLookup<Veranstaltungsorte['fields']>;
export type CreateBuchungen = StripLookup<Buchungen['fields']>;