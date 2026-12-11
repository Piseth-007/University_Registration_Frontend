import type { OfficerSidebarItem } from '../types/admissions'

export const officerSidebarItems: OfficerSidebarItem[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'applications', label: 'Applications' },
  { id: 'admission-decisions', label: 'Admission Decisions' },
  { id: 'examinations', label: 'Examinations' },
  { id: 'support-tickets', label: 'Support Tickets' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'my-profile', label: 'My Profile' },
]

export const adminSidebarItems: OfficerSidebarItem[] = [
  { id: 'reports', label: 'Overview & Reports' },
  { id: 'admin-programs', label: 'Faculties & Majors' },
  { id: 'admin-users', label: 'Staff & Student Users' },
  { id: 'admin-settings', label: 'Intake & Publishing' },
  { id: 'admin-audit', label: 'Audit Logs' },
]
