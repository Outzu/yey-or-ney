export interface Contact {
  email: string;
  firstName: string;
  lastName: string;
  /** Prefixul țării, de exemplu +40; numărul e separat, fără prefix. */
  phoneCode: string;
  phone: string;
  /** Cod ISO de țară sau XX pentru altă țară. */
  country: string;
  city: string;
  region: string;
}

/** Țările din formular, în ordinea din listă, cu prefixul lor. */
export const COUNTRIES = [
  ['RO', '+40'], ['MD', '+373'], ['BG', '+359'], ['HU', '+36'], ['RS', '+381'], ['UA', '+380'],
  ['DE', '+49'], ['AT', '+43'], ['IT', '+39'], ['ES', '+34'], ['FR', '+33'], ['NL', '+31'],
  ['BE', '+32'], ['GB', '+44'], ['IE', '+353'], ['PL', '+48'], ['GR', '+30'], ['US', '+1'],
] as const;

export const OTHER_COUNTRY = 'XX';

export const COUNTIES = [
  'Alba', 'Arad', 'Argeș', 'Bacău', 'Bihor', 'Bistrița-Năsăud', 'Botoșani', 'Brașov', 'Brăila', 'București',
  'Buzău', 'Caraș-Severin', 'Călărași', 'Cluj', 'Constanța', 'Covasna', 'Dâmbovița', 'Dolj', 'Galați', 'Giurgiu',
  'Gorj', 'Harghita', 'Hunedoara', 'Ialomița', 'Iași', 'Ilfov', 'Maramureș', 'Mehedinți', 'Mureș', 'Neamț', 'Olt',
  'Prahova', 'Satu Mare', 'Sălaj', 'Sibiu', 'Suceava', 'Teleorman', 'Timiș', 'Tulcea', 'Vaslui', 'Vâlcea', 'Vrancea',
] as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\d[\d ]{4,16}\d$/;

/** Datele de contact curățate sau undefined dacă lipsește ori e greșit ceva. */
export function parseContact(value: unknown): Contact | undefined {
  const body = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const text = (key: keyof Contact) => (typeof body[key] === 'string' ? body[key].trim() : '');
  const contact: Contact = {
    email: text('email'), firstName: text('firstName'), lastName: text('lastName'),
    phoneCode: text('phoneCode'), phone: text('phone'),
    country: text('country'), city: text('city'), region: text('region'),
  };
  const filled = (key: keyof Contact, max: number) => contact[key].length >= 1 && contact[key].length <= max;
  const valid =
    contact.email.length <= 120 && EMAIL.test(contact.email) &&
    filled('firstName', 60) && filled('lastName', 60) && filled('city', 80) && filled('region', 80) &&
    COUNTRIES.some(([, code]) => code === contact.phoneCode) && PHONE.test(contact.phone) &&
    (contact.country === OTHER_COUNTRY || COUNTRIES.some(([country]) => country === contact.country));
  return valid ? contact : undefined;
}
