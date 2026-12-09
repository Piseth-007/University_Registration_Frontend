import type {
  DocVerificationInteractionState,
  DocVerificationStatus,
  DocVerificationType,
} from '../types/admissions'

export const docVerificationStatePresets: Array<{
  id: DocVerificationInteractionState
  label: string
}> = [
  { id: 'default', label: 'Default List' },
  { id: 'filtered', label: 'Search / Filtered' },
  { id: 'pending', label: 'Pending' },
  { id: 'verified', label: 'Verified' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'replacement', label: 'Needs Replacement' },
  { id: 'preview', label: 'Preview Workspace' },
  { id: 'confirm', label: 'Confirmation Dialog' },
  { id: 'success', label: 'Success Notification' },
  { id: 'empty', label: 'Empty State' },
  { id: 'loading', label: 'Loading' },
]

export const docStatusFilterOptions: Array<'All Statuses' | DocVerificationStatus> = [
  'All Statuses',
  'Pending',
  'Verified',
  'Rejected',
  'Needs Replacement',
]

export const docTypeFilterOptions: Array<'All Document Types' | DocVerificationType> = [
  'All Document Types',
  'Application Fee Payment Slip',
  'High School Certificate',
  'National ID / Passport',
  'Student Photograph',
  'Birth Certificate',
  'Other Supporting Documents',
]

export const docFacultyFilterOptions = [
  'All Faculties',
  'Faculty of Information Technology',
  'Faculty of Engineering',
  'Faculty of Science',
  'Faculty of Social Sciences',
  'Faculty of Humanities',
]

export const docDateRangeOptions = [
  'All Upload Dates',
  'Last 7 Days',
  'This Month',
  'Previous Month',
]
