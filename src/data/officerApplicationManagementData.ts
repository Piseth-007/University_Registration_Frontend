import type {
  OfficerManagedAppStatus,
  OfficerManagementInteractionState,
} from '../types/admissions'

export const officerManagementStatePresets: Array<{
  id: OfficerManagementInteractionState
  label: string
}> = [
  { id: 'default', label: '1. Default List' },
  { id: 'search-filtered', label: '2. Filtered Results' },
  { id: 'bulk-selected', label: '3. Bulk Toolbar' },
  { id: 'detail-drawer', label: '4. Detail Drawer' },
  { id: 'no-results', label: '5. No Applications Found' },
  { id: 'loading', label: '6. Loading Table' },
  { id: 'permission-denied', label: '7. Permission Denied' },
  { id: 'confirm-dialog', label: '8. Confirmation Dialog' },
  { id: 'action-success', label: '9. Successful Action' },
]

export const officerManagementSummaryCards = [
  {
    id: 'mgmt-total',
    label: 'Total Applications',
    count: '0',
    indicatorText: 'All intake records',
    icon: 'total' as const,
    accent: 'burgundy' as const,
  },
  {
    id: 'mgmt-new',
    label: 'New Applications',
    count: '0',
    indicatorText: 'Submitted & awaiting officer assignment',
    icon: 'new' as const,
    accent: 'blue' as const,
  },
  {
    id: 'mgmt-review',
    label: 'Under Review',
    count: '0',
    indicatorText: 'Currently assigned to verification officers',
    icon: 'review' as const,
    accent: 'amber' as const,
  },
  {
    id: 'mgmt-correction',
    label: 'Need Correction',
    count: '0',
    indicatorText: 'Pending applicant document or info update',
    icon: 'correction' as const,
    accent: 'orange' as const,
  },
]

export const officerStatusFilterOptions: Array<'All Statuses' | OfficerManagedAppStatus> = [
  'All Statuses',
  'Draft',
  'Submitted',
  'Under Review',
  'Need Correction',
  'Resubmitted',
  'Approved',
  'Rejected',
]

export const officerAcademicYearOptions = ['All Years', '2026–2027', '2027–2028', '2025–2026']

export const officerFacultyOptions = [
  'All Faculties',
  'Faculty of Information Technology',
  'Faculty of Engineering',
  'Faculty of Science',
  'Faculty of Social Sciences',
  'Faculty of Development Studies',
  'Faculty of Humanities',
]

export const officerMajorOptions = [
  'All Majors',
  'Information Technology',
  'Computer Science',
  'Telecommunication & Electronics',
  'Bio-Engineering',
  'Mathematics',
  'Sociology',
  'Community Development',
  'English Literature',
]

export const officerDateRangeOptions = [
  'All Submission Dates',
  'Last 7 Days',
  'This Month',
  'Previous Month',
]

export const assignableOfficersList = ['Unassigned']
