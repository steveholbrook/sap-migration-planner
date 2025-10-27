/**
 * SNP SAP Migration Planner - Configuration File
 * Contains all constants, default values, and configuration settings
 */

// Application version
const APP_VERSION = '2.0.0';

// Default Phase Configuration
const DEFAULT_PHASES = [
  { name: 'Project Setup', percentage: 5, included: true },
  { name: 'Analysis', percentage: 10, included: true },
  { name: 'Design', percentage: 15, included: true },
  { name: 'Implementation', percentage: 30, included: true },
  { name: 'Test', percentage: 25, included: true },
  { name: 'Go-Live', percentage: 8, included: true },
  { name: 'Hypercare', percentage: 5, included: true },
  { name: 'Review', percentage: 2, included: true }
];

// Resource Types Available
const RESOURCE_TYPES = [
  'Project Manager',
  'Technical Architect',
  'Logistics Consultant',
  'Finance Consultant',
  'Service Consultant',
  'SNP Validate Consultant',
  'TDO Consultant',
  'NZD Consultant',
  'Technical Consultant',
  'Technical Lead',
  'Business Analyst',
  'Data Migration Specialist',
  'Integration Consultant',
  'Security Consultant',
  'Change Management Lead'
];

// Resource Weighting Options and their monthly hours
const RESOURCE_WEIGHTINGS = {
  'Full-Time': 160,
  'Part-Time': 80,
  'Enablement': 30,
  'Light Touch': 20,
  'Shadow': 10
};

// Distribution Patterns
const DISTRIBUTION_PATTERNS = [
  'Even',
  'Front Load',
  'Back Load',
  'Decline',
  'Increase'
];

// Support Technologies
const SUPPORT_TECHNOLOGIES = [
  { value: 'TDO', label: 'TDO (Test Data Orchestration)', hours: 100 },
  { value: 'SNP Validate', label: 'SNP Validate', hours: 100 },
  { value: 'RESC Shell', label: 'RESC Shell', hours: 100 }
];

// Default Model Coefficients
const DEFAULT_COEFFICIENTS = {
  basePerMonth: 200,
  perModule: 20,
  perTb: 10,
  riskMultiplier: 1.00,
  overheadPct: 15,
  maturityMultiplier: 1.00
};

// Default Special Instructions
const DEFAULT_INSTRUCTIONS = [
  {
    id: 'data-volume',
    title: 'Data Volume and Database Size',
    description: 'For every TB over 5TB baseline, add 1-2 days contingency for testing and go-live phases.',
    days: 2
  },
  {
    id: 'transformation',
    title: 'Transformation Complexity',
    description: 'Add 15-20% contingency to Design/Build phases for complex transformations.',
    days: 3
  },
  {
    id: 'custom-objects',
    title: 'Custom Objects Discovery',
    description: 'Add 5-10 days discovery buffer for custom object dependencies.',
    days: 10
  },
  {
    id: 'decision-making',
    title: 'Decision-Making Buffer',
    description: 'Add 2-3 days for customer acceptance milestones.',
    days: 3
  },
  {
    id: 'staff-availability',
    title: 'Staff & System Availability',
    description: 'Add 5 days startup buffer for access and availability.',
    days: 5
  }
];

// Phase Colors for Timeline Visualization
const PHASE_COLORS = [
  '#4CAF50', // Green
  '#2196F3', // Blue
  '#FF9800', // Orange
  '#9C27B0', // Purple
  '#F44336', // Red
  '#00BCD4', // Cyan
  '#FFC107', // Amber
  '#795548'  // Brown
];

// Local Storage Keys
const STORAGE_KEYS = {
  PROJECTS: 'snp_migration_projects',
  CURRENT_PROJECT: 'snp_current_project',
  AUTO_SAVE: 'snp_auto_save_enabled',
  LAST_SAVE: 'snp_last_save_timestamp'
};

// Auto-save Configuration
const AUTO_SAVE_CONFIG = {
  enabled: true,
  intervalMs: 30000, // 30 seconds
  showIndicator: true,
  indicatorDurationMs: 2000 // 2 seconds
};

// Export Configuration (Optional - for ES6 modules)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    APP_VERSION,
    DEFAULT_PHASES,
    RESOURCE_TYPES,
    RESOURCE_WEIGHTINGS,
    DISTRIBUTION_PATTERNS,
    SUPPORT_TECHNOLOGIES,
    DEFAULT_COEFFICIENTS,
    DEFAULT_INSTRUCTIONS,
    PHASE_COLORS,
    STORAGE_KEYS,
    AUTO_SAVE_CONFIG
  };
}