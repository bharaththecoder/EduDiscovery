import type { University } from '@/types';

export const COLLEGE_CATEGORIES = [
  'Affiliated with JNTU',
  'Autonomous',
  'Deemed to be University',
  'Private University',
] as const;

export type CollegeCategory = (typeof COLLEGE_CATEGORIES)[number];

const DEEMED_UNIVERSITY_IDS = new Set([
  'gitam',
  'kl-university',
  'vignan-university',
  'amrita-ap',
  'sssihl-prasanthi-nilayam',
  'vr-siddhartha', // Siddhartha Academy of Higher Education (2024)
  'nri-institute', // Dr. RVR NRI University
  'gmrit-rajam', // GMR Institute of Technology (Deemed-to-be University)
]);

const PRIVATE_UNIVERSITY_IDS = new Set([
  'srm-ap',
  'vit-ap',
  'krea-university-sri-city',
  'centurion-university-vizianagaram',
  'annamacharya-university-rajampet',
  'aec-surampalem', // Aditya University (AP Act No. 2 of 2024)
]);

const JNTU_AFFILIATED_IDS = new Set([
  'jntuk',
  'jntua-anantapur',
  'kiet-kakinada',
]);

/**
 * Classifies any institution strictly into one of the 4 canonical categories:
 * Affiliated with JNTU | Autonomous | Deemed to be University | Private University
 */
export function getCollegeCategory(
  uni: Pick<University, 'id' | 'category' | 'name'>
): CollegeCategory {
  if (DEEMED_UNIVERSITY_IDS.has(uni.id)) return 'Deemed to be University';
  if (PRIVATE_UNIVERSITY_IDS.has(uni.id)) return 'Private University';
  if (JNTU_AFFILIATED_IDS.has(uni.id)) return 'Affiliated with JNTU';

  const raw = (uni.category || '').trim();
  if ((COLLEGE_CATEGORIES as readonly string[]).includes(raw)) {
    return raw as CollegeCategory;
  }

  const lower = `${raw} ${uni.name}`.toLowerCase();
  if (lower.includes('deemed')) return 'Deemed to be University';
  if (lower.includes('private university')) return 'Private University';
  if (lower.includes('jntu')) return 'Affiliated with JNTU';

  return 'Autonomous';
}
