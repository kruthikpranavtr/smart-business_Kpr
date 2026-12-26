// Storage Service for SMARTORA
// Handles localStorage persistence, automatic seeding, and multi-tenant store reset

import * as seed from '../data/seed';
import { matchesTenant } from '../utils/tenantUtils';

const STORAGE_KEYS = {
  ORGANIZATIONS: 'smartora_organizations',
  ACTIVE_ORG_ID: 'smartora_active_org_id',
  VERIFICATION_REQUESTS: 'smartora_verification_requests',
  TRANSACTIONS: 'smartora_financial_transactions',
  USERS: 'smartora_users',
  STUDENTS: 'smartora_students',
  CUSTOMERS: 'smartora_customers',
  EMPLOYEES: 'smartora_employees',
  DEPARTMENTS: 'smartora_departments',
  TASKS: 'smartora_tasks',
  ATTENDANCE: 'smartora_attendance',
  PRODUCTS: 'smartora_products',
  SALES: 'smartora_sales',
  INVOICES: 'smartora_invoices',
  SUPPLIERS: 'smartora_suppliers',
  PROJECTS: 'smartora_projects',
  APPOINTMENTS: 'smartora_appointments',
  EXPENSES: 'smartora_expenses',
  AUTOMATION_RULES: 'smartora_automation_rules',
  NOTIFICATIONS: 'smartora_notifications',
  AUDIT_LOGS: 'smartora_audit_logs',
  SUBSCRIPTIONS: 'smartora_subscriptions',
  PLATFORM_STATS: 'smartora_platform_stats',
  KNOWLEDGE_BASE_DOCS: 'smartora_knowledge_base_docs',
  AGENT_RUNS: 'smartora_agent_runs',
  PENDING_APPROVALS: 'smartora_pending_approvals',
  AUTOMATION_LOG: 'smartora_automation_log',
  SEED_VERSION: 'smartora_seed_version',
  SETTINGS: 'smartora_settings',
  AUTH: 'smartora_auth',
  MODE: 'smartora_view_mode', // 'institution' | 'business'
  COURSES: 'smartora_academic_courses',
  SUBJECTS: 'smartora_academic_subjects',
  EXAMS: 'smartora_academic_exams',
  EXAM_RESULTS: 'smartora_academic_results',
  NOTICES: 'smartora_academic_notices',
  ROOMS: 'smartora_hotel_rooms',
  RESERVATIONS: 'smartora_hotel_reservations',
  GUESTS: 'smartora_hotel_guests',
  HOUSEKEEPING: 'smartora_hotel_housekeeping'
};

// The start data of every list
const START = () => ({
  ORGANIZATIONS: seed.INITIAL_ORGANIZATIONS,
  VERIFICATION_REQUESTS: seed.INITIAL_VERIFICATION_REQUESTS,
  USERS: seed.INITIAL_USERS,
  STUDENTS: seed.INITIAL_STUDENTS,
  CUSTOMERS: seed.INITIAL_CUSTOMERS,
  EMPLOYEES: seed.INITIAL_EMPLOYEES,
  DEPARTMENTS: seed.INITIAL_DEPARTMENTS,
  TASKS: seed.INITIAL_TASKS,
  ATTENDANCE: seed.INITIAL_ATTENDANCE_LOGS,
  PRODUCTS: seed.INITIAL_PRODUCTS,
  SALES: seed.INITIAL_SALES,
  INVOICES: seed.INITIAL_INVOICES,
  SUPPLIERS: seed.INITIAL_SUPPLIERS,
  PROJECTS: seed.INITIAL_PROJECTS,
  APPOINTMENTS: seed.INITIAL_APPOINTMENTS,
  EXPENSES: seed.INITIAL_EXPENSES,
  TRANSACTIONS: seed.INITIAL_TRANSACTIONS,
  AUTOMATION_RULES: seed.INITIAL_AUTOMATION_RULES,
  AUTOMATION_LOG: seed.INITIAL_AUTOMATION_LOG,
  NOTIFICATIONS: seed.INITIAL_NOTIFICATIONS,
  AUDIT_LOGS: seed.INITIAL_AUDIT_LOGS,
  SUBSCRIPTIONS: seed.INITIAL_SUBSCRIPTIONS,
  KNOWLEDGE_BASE_DOCS: seed.INITIAL_KNOWLEDGE_DOCS,
  AGENT_RUNS: seed.INITIAL_AGENT_RUNS,
  PENDING_APPROVALS: seed.INITIAL_PENDING_APPROVALS
});

// Lists that DataContext fills by itself when they are missing
const FILLED_LATER = ['COURSES', 'SUBJECTS', 'EXAMS', 'EXAM_RESULTS', 'NOTICES', 'ROOMS', 'RESERVATIONS', 'GUESTS', 'HOUSEKEEPING'];

const START_SETTINGS = {
  timezone: 'Asia/Kolkata (IST)',
  currency: 'INR (₹)',
  currencySymbol: '₹',
  attendanceThreshold: 75,
  notifications: { email: true, taskAlerts: true, inventoryAlerts: true, attendanceAlerts: true, invoiceAlerts: true },
  security: { twoFactor: false, sessionTimeout: '60 minutes' },
  ai: { autoInsights: true, confidenceThreshold: 85 }
};

const isDemoRecord = record => {
  const key = record.orgId || record.organization_id || record.organizationId || record.companyId || record.id;
  return seed.DEMO_ORG_KEYS.includes(String(key).toLowerCase());
};

export const storageService = {
  getKeys: () => STORAGE_KEYS,

  getItem: (key, fallback) => {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : fallback;
    } catch (e) {
      console.error(`Error reading ${key} from localStorage`, e);
      return fallback;
    }
  },

  setItem: (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error(`Error writing ${key} to localStorage`, e);
    }
  },

  /**
   * Fills the browser with the demo records on the first visit. When the demo records of the app have
   * changed since the last visit, the five demo businesses get the new ones; a business that the
   * visitor made (its sales, staff, invoices ...) is kept as it is.
   */
  initializeData: () => {
    const old = Number(localStorage.getItem(STORAGE_KEYS.SEED_VERSION)) || 0;
    const outdated = old !== seed.SEED_VERSION;
    const ownOrgs = outdated ? storageService.getItem(STORAGE_KEYS.ORGANIZATIONS, []).filter(o => !isDemoRecord(o)) : [];

    for (const [name, rows] of Object.entries(START())) {
      const key = STORAGE_KEYS[name];
      const saved = localStorage.getItem(key);
      if (saved && !outdated) continue;
      const kept = saved
        ? storageService.getItem(key, []).filter(r => r && ownOrgs.some(o => (name === 'ORGANIZATIONS' ? r.id === o.id : matchesTenant(r, o))))
        : [];
      storageService.setItem(key, [...kept, ...rows]);
    }
    if (outdated) {
      // The search index of the documents is built again from the new list on the next question
      localStorage.removeItem('smartora_vector_chunks');
      FILLED_LATER.forEach(name => localStorage.removeItem(STORAGE_KEYS[name]));
      for (const org of ownOrgs) {
        const rules = storageService.getItem(STORAGE_KEYS.AUTOMATION_RULES, []);
        if (!rules.some(r => r.kind && matchesTenant(r, org))) {
          storageService.setItem(STORAGE_KEYS.AUTOMATION_RULES, [...seed.rulesFor(org.id), ...rules.filter(r => !matchesTenant(r, org))]);
        }
      }
      storageService.setItem(STORAGE_KEYS.SEED_VERSION, seed.SEED_VERSION);
    }
    if (!localStorage.getItem(STORAGE_KEYS.ACTIVE_ORG_ID)) storageService.setItem(STORAGE_KEYS.ACTIVE_ORG_ID, 'org-004'); // ABC Retail Store
    if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) storageService.setItem(STORAGE_KEYS.SETTINGS, START_SETTINGS);
  },

  // Puts the five demo businesses back to their start. A business the visitor made stays.
  resetAllData: () => {
    localStorage.removeItem(STORAGE_KEYS.SEED_VERSION);
    storageService.initializeData();
  }
};

// Before the first render: the app used to read empty lists on a first visit
storageService.initializeData();
