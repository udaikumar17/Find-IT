/**
 * Campus location registry with relative spatial coordinates (in meters from campus center)
 * and semantic aliases for proximity evaluation by the Context Agent.
 */
export const CAMPUS_LOCATIONS = [
  {
    id: 'central_library',
    name: 'Central Library',
    zone: 'academic_core',
    aliases: ['library', 'reading hall', 'study hall', 'digital library', 'book bank'],
    coords: { x: 100, y: 120 },
  },
  {
    id: 'engineering_block_a',
    name: 'Engineering Block A',
    zone: 'academic_core',
    aliases: ['block a', 'cs department', 'computer lab', 'cse block', 'lecture hall a'],
    coords: { x: 180, y: 150 },
  },
  {
    id: 'engineering_block_b',
    name: 'Engineering Block B',
    zone: 'academic_core',
    aliases: ['block b', 'ece block', 'electronics lab', 'mechanical wing'],
    coords: { x: 250, y: 170 },
  },
  {
    id: 'science_hub',
    name: 'Science & Innovation Hub',
    zone: 'academic_core',
    aliases: ['science building', 'chemistry lab', 'physics block', 'auditorium'],
    coords: { x: 140, y: 230 },
  },
  {
    id: 'student_union',
    name: 'Student Union Center',
    zone: 'social_hub',
    aliases: ['student center', 'union', 'club room', 'activity center', 'seminar hall'],
    coords: { x: 320, y: 280 },
  },
  {
    id: 'main_cafeteria',
    name: 'Main Cafeteria & Food Court',
    zone: 'social_hub',
    aliases: ['cafeteria', 'canteen', 'food court', 'coffee shop', 'mess'],
    coords: { x: 360, y: 310 },
  },
  {
    id: 'sports_complex',
    name: 'Campus Sports Complex',
    zone: 'recreation',
    aliases: ['gym', 'stadium', 'basketball court', 'sports ground', 'fitness center'],
    coords: { x: 560, y: 420 },
  },
  {
    id: 'hostel_north',
    name: 'North Residence Halls',
    zone: 'residential',
    aliases: ['north hostel', 'boys hostel', 'dormitory north', 'hostel block 1'],
    coords: { x: 640, y: 140 },
  },
  {
    id: 'hostel_south',
    name: 'South Residence Halls',
    zone: 'residential',
    aliases: ['south hostel', 'girls hostel', 'dormitory south', 'hostel block 2'],
    coords: { x: 620, y: 520 },
  },
  {
    id: 'main_gate',
    name: 'Main Gate & Transit Plaza',
    zone: 'perimeter',
    aliases: ['main gate', 'bus stop', 'parking lot', 'security gate', 'shuttle stop'],
    coords: { x: 40, y: 480 },
  },
];

export const ITEM_CATEGORIES = [
  'ID Card',
  'Smartphone',
  'Laptop',
  'Wallet',
  'Watch',
  'Book',
  'Earbuds & Headphones',
  'Bag & Backpack',
  'Keys',
  'Other Accessories',
];
