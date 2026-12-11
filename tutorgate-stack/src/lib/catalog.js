export const LEVELS = [
  'Basic 1', 'Basic 2', 'Basic 3', 'Basic 4', 'Basic 5', 'Basic 6',
  'Basic 7', 'Basic 8', 'Basic 9', 'SHS 1', 'SHS 2', 'SHS 3',
];

export const EXAM_LEVELS = [
  'Basic 4', 'Basic 5', 'Basic 6',
  'Basic 7', 'Basic 8', 'Basic 9',
  'SHS 1', 'SHS 2', 'SHS 3',
];

export const SUBJECTS = [
  { slug: 'mathematics', name: 'Mathematics' },
  { slug: 'english-language', name: 'English Language' },
  { slug: 'integrated-science', name: 'Integrated Science' },
  { slug: 'social-studies', name: 'Social Studies' },
  { slug: 'computing', name: 'Computing' },
  { slug: 'creative-arts', name: 'Creative Arts' },
  { slug: 'ghanaian-language', name: 'Ghanaian Language' },
  { slug: 'french', name: 'French' },
  { slug: 'rme', name: 'Religious & Moral Education' },
  { slug: 'career-technology', name: 'Career Technology' },
  { slug: 'physics', name: 'Physics' },
  { slug: 'chemistry', name: 'Chemistry' },
  { slug: 'biology', name: 'Biology' },
  { slug: 'elective-mathematics', name: 'Elective Mathematics' },
  { slug: 'economics', name: 'Economics' },
  { slug: 'government', name: 'Government' },
  { slug: 'geography', name: 'Geography' },
  { slug: 'literature', name: 'Literature in English' },
];

export const EXAM_TYPES = [
  { value: 'midterm', label: 'Mid-term exam', blurb: 'Half-term check on the current strand', price: 30 },
  { value: 'end-of-term', label: 'End-of-term exam', blurb: 'Full term paper before the school exam', price: 45 },
  { value: 'bece-mock', label: 'BECE mock', blurb: 'JHS 3 mock in BECE format', price: 60 },
  { value: 'wassce-mock', label: 'WASSCE mock', blurb: 'SHS 3 mock in WASSCE format', price: 60 },
];

export const REGIONS = [
  'Greater Accra', 'Ashanti', 'Central', 'Eastern', 'Western', 'Western North',
  'Volta', 'Oti', 'Northern', 'Savannah', 'North East', 'Upper East', 'Upper West',
  'Bono', 'Bono East', 'Ahafo',
];

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const subjectName = (slug) => SUBJECTS.find((s) => s.slug === slug)?.name || slug;

export const cedi = (amount) =>
  new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(amount) || 0);

export const examLabel = (value) => EXAM_TYPES.find((e) => e.value === value)?.label || value;

export const examPlanPrice = (subjectCount) => {
  const n = Number(subjectCount) || 0;
  if (n <= 2) return 5;
  if (n === 3) return 7.5;
  if (n === 4) return 10;
  return 15; // 5 and above
};