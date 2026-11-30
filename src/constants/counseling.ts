import type { ReservationCategory } from '@/services/officialCutoffService';

export const EAPCET_CATEGORIES = [
  { key: 'OC', label: 'OC (General Merit)' },
  { key: 'EWS', label: 'EWS (10% Quota)' },
  { key: 'BC-A', label: 'BC-A (7%)' },
  { key: 'BC-B', label: 'BC-B (10%)' },
  { key: 'BC-C', label: 'BC-C (1%)' },
  { key: 'BC-D', label: 'BC-D (7%)' },
  { key: 'BC-E', label: 'BC-E (4%)' },
  { key: 'SC', label: 'SC (15%)' },
  { key: 'ST', label: 'ST (6%)' },
];

export const EAPCET_CATEGORY_TABS: Array<{ key: ReservationCategory; label: string }> = [
  { key: 'OC', label: 'OC (Open Competition)' },
  { key: 'OC_EWS', label: 'OC-EWS' },
  { key: 'BCA', label: 'BC-A' },
  { key: 'BCB', label: 'BC-B' },
  { key: 'BCC', label: 'BC-C' },
  { key: 'BCD', label: 'BC-D' },
  { key: 'BCE', label: 'BC-E' },
  { key: 'SC', label: 'SC' },
  { key: 'ST', label: 'ST' },
];

export const EAPCET_GENDERS = ['Boys / General', 'Girls (33% Quota)'];

export const EAPCET_BRANCHES = [
  { code: 'All', label: 'All Branches' },
  { code: 'CSE', label: 'CSE' },
  { code: 'AI/ML/DS', label: 'AI & Data Sci' },
  { code: 'IT', label: 'IT' },
  { code: 'ECE', label: 'ECE' },
  { code: 'EEE', label: 'EEE' },
  { code: 'Mechanical', label: 'Mechanical' },
  { code: 'Civil', label: 'Civil' },
];

export const EAPCET_RANK_PRESETS = [
  { label: '< 2.5K', value: 2000 },
  { label: '5K', value: 5000 },
  { label: '15K', value: 15000 },
  { label: '30K', value: 30000 },
  { label: '50K', value: 50000 },
  { label: '80K+', value: 85000 },
];

export const AP_CITIES = [
  'Amaravati', 'Anantapur', 'Bapatla', 'Bhimavaram', 'Gudlavalleru', 'Guntur',
  'Kadapa', 'Kakinada', 'Kuppam', 'Kurnool', 'Machilipatnam', 'Mylavaram',
  'Narasaraopeta', 'Nellore', 'Nuzvid', 'Ongole', 'Prasanthi Nilayam', 'Puttur',
  'Rajam', 'Rajamahendravaram', 'Rajampet', 'Sri City', 'Surampalem',
  'Tadepalligudem', 'Tekkali', 'Tirupati', 'Vijayawada', 'Visakhapatnam', 'Vizianagaram',
];

export const PROFILE_CATEGORY_OPTIONS = [
  { value: 'OC', label: 'OC (Open Competition)' },
  { value: 'OC_EWS', label: 'OC-EWS (Economically Weaker Section)' },
  { value: 'BCA', label: 'BC-A (Backward Class Group A)' },
  { value: 'BCB', label: 'BC-B (Backward Class Group B)' },
  { value: 'BCC', label: 'BC-C (Backward Class Group C)' },
  { value: 'BCD', label: 'BC-D (Backward Class Group D)' },
  { value: 'BCE', label: 'BC-E (Backward Class Group E)' },
  { value: 'SC', label: 'SC (Scheduled Caste)' },
  { value: 'ST', label: 'ST (Scheduled Tribe)' },
];

export const PROFILE_BRANCH_OPTIONS = [
  { code: 'CSE', label: 'Computer Science (CSE)' },
  { code: 'CSM', label: 'AI & Machine Learning (CSM)' },
  { code: 'CSD', label: 'Data Science (CSD)' },
  { code: 'INF', label: 'Information Tech (INF)' },
  { code: 'ECE', label: 'Electronics & Comm (ECE)' },
  { code: 'EEE', label: 'Electrical & Electronics (EEE)' },
  { code: 'MEC', label: 'Mechanical Engg (MEC)' },
  { code: 'CIV', label: 'Civil Engg (CIV)' },
];


