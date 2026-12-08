import type {
  OfficerActivityFeedItem,
  OfficerDashboardInteractionState,
  OfficerFacultyApplicantBar,
  OfficerMonthlySubmissionPoint,
  OfficerPendingTaskItem,
  OfficerSidebarItem,
  OfficerStatCardItem,
  OfficerStatusDistributionItem,
} from '../types/admissions'

export const officerProfileSummary = {
  officerName: 'Sokha Meas',
  roleTitle: 'Senior Admission Officer',
  department: 'Office of Admissions & Academic Records',
  officerId: 'OFF-2026-018',
  avatarInitials: 'AO',
  permissionTier: 'Tier 1 Verification Officer (Final Approval by Academic Senate)',
}

export const officerSidebarItems: OfficerSidebarItem[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'applications', label: 'Applications', badge: '320' },
  { id: 'document-verification', label: 'Document Verification', badge: '85' },
  { id: 'admission-decisions', label: 'Admission Decisions' },
  { id: 'notifications', label: 'Notifications', badge: '4' },
  { id: 'my-profile', label: 'My Profile' },
]

export const adminSidebarItems: OfficerSidebarItem[] = [
  { id: 'reports', label: 'Overview & Reports' },
  { id: 'admin-programs', label: 'Faculties & Majors' },
  { id: 'admin-users', label: 'Staff & Student Users' },
  { id: 'admin-settings', label: 'Intake & Publishing' },
  { id: 'admin-audit', label: 'Audit Logs' },
]

export const officerInteractionStatePresets: Array<{
  id: OfficerDashboardInteractionState
  label: string
}> = [
  { id: 'default', label: '1. Default Dashboard' },
  { id: 'loading', label: '2. Loading Statistics' },
  { id: 'empty-applications', label: '3. Empty Applications' },
  { id: 'no-pending-tasks', label: '4. No Pending Tasks' },
  { id: 'filtered-table', label: '5. Filtered Table' },
  { id: 'notification-dropdown', label: '6. Notification Dropdown' },
  { id: 'profile-dropdown', label: '7. Profile Dropdown' },
]

export const officerStatCards: OfficerStatCardItem[] = [
  {
    id: 'stat-total',
    label: 'Total Applications',
    value: '1,250',
    trendText: '2026–2027 First Intake (Sample Data)',
    icon: 'total',
    accentTone: 'burgundy',
  },
  {
    id: 'stat-pending',
    label: 'Pending Review',
    value: '320',
    trendText: '160 Submitted • 160 Under Review',
    icon: 'pending',
    accentTone: 'amber',
  },
  {
    id: 'stat-correction',
    label: 'Need Correction',
    value: '85',
    trendText: 'Awaiting applicant document re-upload',
    icon: 'correction',
    accentTone: 'orange',
  },
  {
    id: 'stat-approved',
    label: 'Approved Applications',
    value: '720',
    trendText: '57.6% of total intake applications',
    icon: 'approved',
    accentTone: 'green',
  },
]

export const officerStatusDistribution: OfficerStatusDistributionItem[] = [
  { status: 'Approved', count: 720, percentage: 57.6, colorHex: '#166534' },
  { status: 'Submitted', count: 160, percentage: 12.8, colorHex: '#781D2B' },
  { status: 'Under Review', count: 160, percentage: 12.8, colorHex: '#B43E52' },
  { status: 'Need Correction', count: 85, percentage: 6.8, colorHex: '#D97706' },
  { status: 'Draft', count: 65, percentage: 5.2, colorHex: '#6B7280' },
  { status: 'Rejected', count: 60, percentage: 4.8, colorHex: '#991B1B' },
]

export const officerMonthlySubmissions: OfficerMonthlySubmissionPoint[] = [
  { month: 'Jun', count: 85 },
  { month: 'Jul', count: 145 },
  { month: 'Aug', count: 210 },
  { month: 'Sep', count: 260 },
  { month: 'Oct', count: 295 },
  { month: 'Nov', count: 255 },
]

export const officerFacultyApplicants: OfficerFacultyApplicantBar[] = [
  {
    facultyName: 'Faculty of Information Technology',
    shortName: 'Information Technology',
    applicants: 340,
    maxScale: 400,
  },
  {
    facultyName: 'Faculty of Engineering',
    shortName: 'Engineering',
    applicants: 265,
    maxScale: 400,
  },
  {
    facultyName: 'Faculty of Science',
    shortName: 'Science',
    applicants: 210,
    maxScale: 400,
  },
  {
    facultyName: 'Faculty of Social Sciences',
    shortName: 'Social Sciences',
    applicants: 180,
    maxScale: 400,
  },
  {
    facultyName: 'Faculty of Development Studies',
    shortName: 'Development Studies',
    applicants: 140,
    maxScale: 400,
  },
  {
    facultyName: 'Faculty of Humanities',
    shortName: 'Humanities',
    applicants: 115,
    maxScale: 400,
  },
]

export const officerFacultyFilterOptions: string[] = [
  'All Faculties',
  'Faculty of Information Technology',
  'Faculty of Engineering',
  'Faculty of Science',
  'Faculty of Social Sciences',
  'Faculty of Development Studies',
  'Faculty of Humanities',
]

export const officerPendingTasks: OfficerPendingTaskItem[] = [
  {
    id: 'task-review',
    title: 'Applications waiting for review',
    pendingCount: 42,
    priority: 'High',
    targetModule: 'applications',
  },
  {
    id: 'task-docs',
    title: 'Documents requiring verification',
    pendingCount: 28,
    priority: 'High',
    targetModule: 'document-verification',
  },
  {
    id: 'task-recheck',
    title: 'Correction submissions requiring rechecking',
    pendingCount: 14,
    priority: 'Urgent',
    targetModule: 'document-verification',
  },
  {
    id: 'task-decisions',
    title: 'Applications awaiting final decisions',
    pendingCount: 19,
    priority: 'Medium',
    targetModule: 'admission-decisions',
  },
]

export const officerRecentActivities: OfficerActivityFeedItem[] = [
  {
    id: 'act-1',
    activityType: 'Application reviewed',
    description:
      'Reviewed personal & academic background for APP-2026-00125 (Sample Student).',
    dateTime: 'Today, 10:45 AM [Sample]',
    officerResponsible: 'Sokha Meas (Senior Admission Officer)',
  },
  {
    id: 'act-2',
    activityType: 'Document verified',
    description:
      'Verified National ID Card and BacII Result Slip for APP-2026-00122 (Rithy Chhem).',
    dateTime: 'Today, 09:30 AM [Sample]',
    officerResponsible: 'Vannarith Heng (Verification Officer)',
  },
  {
    id: 'act-3',
    activityType: 'Correction requested',
    description:
      'Requested clearer High School Certificate scan for APP-2026-00123 (Bopha Keo).',
    dateTime: 'Yesterday, 04:15 PM [Sample]',
    officerResponsible: 'Sokha Meas (Senior Admission Officer)',
  },
  {
    id: 'act-4',
    activityType: 'Application approved',
    description:
      'Final admission eligibility approved for APP-2026-00121 (Sreyneang Pich).',
    dateTime: 'Yesterday, 02:00 PM [Sample]',
    officerResponsible: 'Dr. Chantha Vann (Admissions Director)',
  },
  {
    id: 'act-5',
    activityType: 'Application rejected',
    description:
      'Recorded non-eligibility decision for APP-2026-00120 due to missing mandatory science prerequisites.',
    dateTime: '14 Nov 2026, 11:20 AM [Sample]',
    officerResponsible: 'Dr. Chantha Vann (Admissions Director)',
  },
]
