/**
 * Canonical localStorage and sessionStorage keys shared across pages, hooks, and services.
 */
export const STORAGE_KEYS = {
  RANK: 'edudiscovery_user_rank',
  CATEGORY: 'edudiscovery_user_category',
  GENDER: 'edudiscovery_user_gender',
  REGION: 'edudiscovery_user_region',
  BUDGET: 'edudiscovery_user_budget',
  BRANCHES: 'edudiscovery_user_branches',
  QUIZ_ANSWERS: 'edudiscovery_quiz_answers',
  QUIZ_COMPLETED: 'edudiscovery_quiz_completed',
  SEARCH_QUERY: 'edudiscovery_search_query',
  SEARCH_CITIES: 'edudiscovery_search_cities',
  SEARCH_BRANCHES: 'edudiscovery_search_branches',
  SEARCH_VIEW_MODE: 'search_view_mode',
  WEB_OPTIONS_LIST: 'edudiscovery_saved_web_options',
} as const;
