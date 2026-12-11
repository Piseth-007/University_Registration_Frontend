export type LanguageCode = 'KH' | 'EN'

export interface NavItem {
  id: string
  label: string
  href: string
  route?: string
}

export interface QuickLinkItem {
  eyebrow: string
  label: string
  href: string
  route?: string
}

export interface AnnouncementItem {
  id: string
  day: string
  month: string
  title: string
  summary: string
  href?: string
}

export interface KeyDateItem {
  label: string
  date: string
}

export type FacultyIconName =
  | 'science'
  | 'business'
  | 'arts'
  | 'engineering'
  | 'law'
  | 'education'

export interface FacultyItem {
  id: string
  icon: FacultyIconName
  badge: string
  departmentCount: number
  title: string
  description: string
}

export interface RequirementItem {
  id: string
  icon: 'diploma' | 'id' | 'transcript' | 'photo'
  title: string
  subtitle: string
}

export interface ApplicationStepItem {
  num: string
  title: string
  description: string
}

export type ExamScheduleStatus = 'Scheduled' | 'Registration Open' | 'Completed'

export interface ExamScheduleItem {
  id: string
  faculty: string
  date: string
  status: ExamScheduleStatus
}

export interface NewsArticleItem {
  id: string
  image: string
  category: string
  date: string
  title: string
  excerpt: string
  cta: string
}

export interface FooterLinkGroup {
  heading: string
  links: Array<{
    label: string
    href: string
  }>
}

/* About University Page Interfaces */
export interface HistoryMilestoneItem {
  year: string
  title: string
  description: string
}

export interface CoreValueItem {
  num: string
  title: string
  description: string
}

export interface AboutFacultyCardItem {
  id: string
  image: string
  eyebrow: string
  title: string
  description: string
}

export interface CampusFacilityItem {
  id: string
  image: string
  title: string
  description: string
}

export interface InstitutionalStatItem {
  metric: string
  title: string
  subtitle: string
}

export interface ContactDetailItem {
  label: string
  value: string
}

/* Faculties & Academic Programs Page Interfaces */
export interface AcademicStructureItem {
  id: string
  label: string
  title: string
  description: string
  placeholderNote: string
}

export interface FacultyDirectoryItem {
  id: string
  name: string
  shortName: string
  image: string
  programCountPlaceholder: string
  description: string
}

export type DegreeLevel = "Bachelor's Degree" | "Master's Degree" | 'Diploma / Foundation'
export type StudyMode = 'Morning' | 'Evening' | 'Night'

export interface AcademicProgramItem {
  id: string
  name: string
  facultyId: string
  facultyName: string
  degreeLevel: DegreeLevel
  studyMode: StudyMode
  studyModes?: StudyMode[]
  durationPlaceholder: string
  degreeAwardedPlaceholder: string
  summary: string
  introduction: string
  learningObjectives: string[]
  curriculumOverview: Array<{
    stage: string
    focus: string
  }>
  admissionRequirements: string[]
  careerOpportunities: string[]
}

export interface AcademicStrengthItem {
  id: string
  num: string
  title: string
  description: string
}

/* News & Announcements Page Interfaces */
export type NewsCategory =
  | 'All News'
  | 'Admissions'
  | 'Academic'
  | 'Events'
  | 'Scholarships'
  | 'Research'

export interface NewsDetailArticle {
  id: string
  title: string
  category: Exclude<NewsCategory, 'All News'>
  datePlaceholder: string
  readTimePlaceholder: string
  authorPlaceholder: string
  image: string
  imageCaption: string
  excerpt: string
  isFeatured?: boolean
  contentParagraphs: string[]
  quote?: string
  keyPoints?: string[]
}

export type OfficialAnnouncementType =
  | 'Admission Announcement'
  | 'Registration Deadline'
  | 'Examination Schedule'
  | 'Admission Result'
  | 'University Notice'

export type AnnouncementStatusLabel =
  | 'OPEN'
  | 'DEADLINE'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'NOTICE'

export interface OfficialAnnouncementRecord {
  id: string
  dayPlaceholder: string
  monthPlaceholder: string
  yearPlaceholder: string
  type: OfficialAnnouncementType
  statusLabel: AnnouncementStatusLabel
  title: string
  summary: string
  referenceCodePlaceholder: string
}

export interface ScholarshipOpportunityItem {
  id: string
  badge: string
  title: string
  coveragePlaceholder: string
  deadlinePlaceholder: string
  eligibilitySummary: string
  status: 'Applications Open' | 'Upcoming' | 'Closing Soon'
}

/* Contact Us Page Interfaces */
export type ContactCardIconType = 'address' | 'phone' | 'email' | 'hours'

export interface ContactInfoBlockItem {
  id: string
  icon: ContactCardIconType
  title: string
  primaryValuePlaceholder: string
  secondaryValuePlaceholder: string
}

export interface UniversityOfficeItem {
  id: string
  name: string
  roleSummary: string
  locationPlaceholder: string
  phonePlaceholder: string
  emailPlaceholder: string
  hoursPlaceholder: string
}

export interface ContactFaqItem {
  id: string
  question: string
  answerPlaceholder: string
  actionLabel?: string
  actionRoute?: string
}

export interface ContactFormPayload {
  fullName: string
  email: string
  phone: string
  subject: string
  message: string
}

/* Student Authentication Interfaces */
export type AuthScreenMode = 'login' | 'register' | 'forgot-password'

export interface StudentLoginPayload {
  email: string
  password: string
  rememberMe: boolean
}

export interface StudentRegisterPayload {
  fullName: string
  email: string
  phone: string
  password: string
  confirmPassword: string
  agreeTerms: boolean
}

export interface StudentForgotPasswordPayload {
  email: string
}

/* Student Dashboard Interfaces */
export type DashboardNavId =
  | 'dashboard'
  | 'my-application'
  | 'examination'
  | 'results'
  | 'notifications'
  | 'my-profile'
  | 'help-support'
  | 'personal-info'
  | 'academic-background'
  | 'faculty-major'
  | 'documents'
  | 'review-submit'
  | 'application-status'
  | 'profile-settings'

export interface DashboardSidebarItem {
  id: DashboardNavId
  label: string
  badge?: string
}

export interface DashboardExamScheduleRow {
  id: string
  subjectOrPaper: string
  examDatePlaceholder: string
  timeSlot: string
  venuePlaceholder: string
  seatStatus: 'Pending Slip' | 'Scheduled' | 'Confirmed'
}

export interface DashboardAnnouncementItem {
  id: string
  referenceCode: string
  datePlaceholder: string
  title: string
  summary: string
  tag: 'Intake Notice' | 'Examination' | 'Scholarship'
}

export type ApplicationStepState = 'completed' | 'current' | 'upcoming'

export interface DashboardProgressStep {
  stepNumber: number
  id: DashboardNavId
  title: string
  shortDescription: string
  status: ApplicationStepState
}

export interface DashboardSummaryCardItem {
  id: string
  label: string
  value: string
  helperText: string
  icon: 'status' | 'documents' | 'faculty' | 'deadline'
  accentTone: 'burgundy' | 'amber' | 'neutral'
}

export interface DashboardChecklistItem {
  id: string
  title: string
  description: string
  categoryLabel: string
  completed: boolean
  targetNavId: DashboardNavId
  actionText: string
}

export interface DashboardNotificationItem {
  id: string
  title: string
  message: string
  timestamp: string
  category: 'Admission Notice' | 'Document Verification' | 'System Alert'
  unread: boolean
}

export interface DashboardAdmissionDateItem {
  id: string
  eventTitle: string
  datePlaceholder: string
  statusLabel: 'Open' | 'Upcoming' | 'Deadline'
}

/* Personal Information Form Page Interfaces */
export interface PersonalInformationFormPayload {
  // 3. Personal Details
  fullNameKhmer: string
  fullNameEnglish: string
  gender: '' | 'Male' | 'Female' | 'Other'
  dateOfBirth: string
  nationality: string
  placeOfBirth: string
  nationalIdOrPassport: string

  // 4. Contact Information
  email: string
  phone: string
  currentAddress: string
  provinceCity: string
  districtKhan: string
  communeSangkat: string
  village: string

  // 5. Family Information
  fatherFullName: string
  fatherOccupation: string
  motherFullName: string
  motherOccupation: string
  emergencyContactName: string
  emergencyContactPhone: string
}

export interface CambodiaProvinceOption {
  id: string
  name: string
  districts: Array<{
    id: string
    name: string
    communes: string[]
  }>
}

/* Academic Background Form Page Interfaces */
export type HighSchoolType = '' | 'Public' | 'Private'
export type ExaminationStatusType = '' | 'Passed' | 'Pending' | 'Not Yet Taken'

export interface AcademicBackgroundFormPayload {
  // 3. High School Information
  highSchoolNameKhmer: string
  highSchoolNameEnglish: string
  provinceCity: string
  districtKhan: string
  schoolType: HighSchoolType
  graduationYear: string

  // 4. High School Examination
  examinationStatus: ExaminationStatusType
  examinationYear: string
  examinationCenter: string
  candidateNumber: string
  totalExaminationScore: string
  gradeResult: string

  // 5. Previous Education
  highestEducationLevel: string
  previousInstitution: string
  additionalQualifications: string
}

/* Faculty & Major Selection Page Interfaces */
export type PortalDegreeLevel = "Associate" | "Bachelor's" | "Master's"
export type PortalStudyMode = 'Morning' | 'Evening' | 'Night'

export interface PortalFacultyCardItem {
  id: string
  name: string
  nameKhmer: string
  shortDescription: string
  programCount: number
  image: string
  icon: 'science' | 'engineering' | 'social' | 'development' | 'humanities' | 'education'
}

export interface PortalMajorProgramItem {
  id: string
  name: string
  nameKhmer: string
  facultyId: string
  facultyName: string
  degreeLevel: PortalDegreeLevel
  studyDuration: string
  studyMode: PortalStudyMode
  shortDescription: string
  available?: boolean
}

/* Document Upload Page Interfaces */
export type DocumentUploadStatus = 'Missing' | 'Uploading' | 'Uploaded' | 'Rejected'

export interface PortalDocumentSlotItem {
  id: string
  title: string
  titleKhmer: string
  required: boolean
  shortExplanation: string
  acceptedFormats: string
  maxFileSizePlaceholder: string
  status: DocumentUploadStatus
  uploadProgress: number
  uploadedFileName: string
  uploadedFileSize: string
  reviewNote?: string
  rejectionReason?: string
  sampleFileName: string
  sampleFileSize: string
}

/* Review & Submit Application Page Interfaces */
export type ReviewDocumentStatus = 'Uploaded' | 'Missing' | 'Rejected'

export interface ReviewDocumentTableRow {
  id: string
  documentName: string
  documentNameKhmer: string
  required: boolean
  uploadedFile: string
  fileType: 'PDF' | 'JPG' | 'PNG' | '—'
  fileSize: string
  status: ReviewDocumentStatus
}

export interface ReviewApplicationSummaryData {
  overview: {
    referenceNumber: string
    applicantName: string
    academicYear: string
    applicationStatus: 'Draft' | 'Submitted'
    submissionDate: string
  }
  personalInfo: {
    fullNameKhmer: string
    fullNameEnglish: string
    gender: string
    dateOfBirth: string
    nationality: string
    phoneNumber: string
    emailAddress: string
    currentAddress: string
  }
  academicBackground: {
    highSchoolName: string
    schoolProvince: string
    graduationYear: string
    examinationYear: string
    examinationResult: string
  }
  facultyMajor: {
    selectedFaculty: string
    selectedMajor: string
    degreeLevel: string
    studyDuration: string
    studyMode: string
  }
}

/* Student Portal Examination Page Interfaces */
export type ExaminationPageState =
  | 'Not Yet Scheduled'
  | 'Scheduled'
  | 'Completed'
  | 'Cancelled'

export interface ExaminationInstructionRule {
  number: number
  title: string
  description: string
}

export interface ExaminationPageData {
  // 2. Page Header
  pageTitle: string
  pageSubtitle: string

  // 3. Examination Status Card
  statusCard: {
    eligibility: string
    status: ExaminationPageState
    examinationDate: string
    examinationSession: string
    examinationCenter: string
  }

  // 4. Examination Schedule Card
  schedule: {
    examinationName: string
    date: string
    startTime: string
    endTime: string
    examinationBuilding: string
    roomNumber: string
    seatNumber: string
    examinationCenterAddress: string
  }

  // 5. Admission Card
  admissionCard: {
    studentName: string
    studentNameKhmer: string
    applicationReferenceNumber: string
    examinationCenter: string
    examinationDateAndTime: string
    roomAndSeatNumber: string
    degreeProgram: string
    academicYear: string
  }

  // 6. Examination Instructions
  instructions: ExaminationInstructionRule[]
}

/* Student Portal Examination Results Page Interfaces */
export type AdmissionDecisionState = 'Accepted' | 'Pending' | 'Not Accepted'

export type ExaminationResultsViewMode = AdmissionDecisionState | 'Empty'

export interface ExaminationScoreRow {
  id: string
  subjectName: string
  subjectNameKhmer: string
  obtainedScore: number
  maximumScore: number
  grade: string
}

export interface ExaminationResultsPageData {
  // 2. Page Header
  pageTitle: string
  pageSubtitle: string

  // 3. Result Overview Card
  overview: {
    applicationReferenceNumber: string
    examinationName: string
    academicYear: string
    resultPublicationDate: string
    overallResultStatus: string
  }

  // 4. Examination Score Table
  scores: ExaminationScoreRow[]
  overallGradeLabel: string

  // 5. Admission Decision Card
  decision: {
    state: AdmissionDecisionState
    selectedFaculty: string
    selectedMajor: string
    acceptedHeading: string
    acceptedMessage: string
    acceptedNextSteps: string[]
    pendingHeading: string
    pendingMessage: string
    notAcceptedHeading: string
    notAcceptedMessage: string
    contactOfficeName: string
    contactEmail: string
    contactPhone: string
    contactLocation: string
  }

  // 6. Result Slip Preview
  resultSlip: {
    studentName: string
    studentNameKhmer: string
    applicationReferenceNumber: string
    examinationDetails: string
    officialResultLabel: string
    publicationDate: string
    authorizedSignatoryTitle: string
    authorizedSignaturePlaceholder: string
  }

  // 7. Empty State
  emptyState: {
    heading: string
    message: string
    expectedWindowHint: string
  }
}

/* Student Portal Notifications Page Interfaces */
export type PortalNotificationCategory =
  | 'Admission'
  | 'Documents'
  | 'Examination'
  | 'Results'
  | 'University Announcements'

export type PortalNotificationFilterTab = 'All' | PortalNotificationCategory

export interface PortalNotificationItem {
  id: string
  category: PortalNotificationCategory
  title: string
  shortDescription: string
  fullMessage: string
  dateTime: string
  publicationDate: string
  unread: boolean
  relatedApplicationReference?: string
  senderOffice: string
  actionLabel: string
  actionRoute: string
}

/* Student Portal My Profile & Settings Page Interfaces */
export type ProfileInteractionState =
  | 'default'
  | 'edit-mode'
  | 'restricted'
  | 'validation-errors'
  | 'password-modal'
  | 'saved-success'

export interface StudentProfilePageData {
  // 3. Page Header
  pageTitle: string
  pageSubtitle: string

  // 4. Profile Summary Card
  summary: {
    avatarInitials: string
    fullName: string
    studentId: string
    emailAddress: string
    phoneNumber: string
    accountStatus: 'Active' | 'Pending Verification'
  }

  // 5. Personal Information (Identity Snapshot)
  personalInfo: {
    fullNameEnglish: string
    fullNameKhmer: string
    gender: string
    dateOfBirth: string
    nationality: string
    isVerifiedIdentityLocked: boolean
  }

  // 6. Contact Information
  contactInfo: {
    emailAddress: string
    phoneNumber: string
    currentAddress: string
    provinceCity: string
    district: string
    commune: string
  }

  // 8. Preferences
  preferences: {
    language: 'English' | 'Khmer'
    emailNotifications: boolean
    inAppNotifications: boolean
  }
}

export interface ChangePasswordFormState {
  currentPassword: string
  newPassword: string
  confirmNewPassword: string
}

/* Student Portal Help & Support Page Interfaces */
export type HelpSupportInteractionState =
  | 'default'
  | 'faq-expanded'
  | 'no-faq-results'
  | 'form-errors'
  | 'request-submitted'
  | 'ticket-details'
  | 'no-tickets'
  | 'loading'

export type HelpFaqCategory =
  | 'Account & Login'
  | 'Student Registration'
  | 'Application Documents'
  | 'Examination'
  | 'Results & Admission'

export type HelpFaqFilterTab = 'All' | HelpFaqCategory

export interface HelpFaqItem {
  id: string
  category: HelpFaqCategory
  question: string
  answer: string
  keywords: string[]
}

export interface HelpContactOfficeCard {
  id: string
  officeName: string
  shortDescription: string
  emailPlaceholder: string
  phonePlaceholder: string
  defaultSupportCategory: SupportTicketCategory
}

export type SupportTicketCategory =
  | 'Account & Login'
  | 'Application'
  | 'Documents'
  | 'Examination'
  | 'Results'
  | 'Technical Issue'
  | 'Other'

export type SupportTicketStatus = 'Open' | 'In Progress' | 'Resolved' | 'Closed'

export interface SupportTicketMessage {
  id: string
  senderRole: 'Student' | 'Support Team'
  senderName: string
  timestamp: string
  message: string
}

export interface SupportTicketItem {
  id: string
  ticketId: string
  subject: string
  category: SupportTicketCategory
  submittedDate: string
  status: SupportTicketStatus
  studentReference: string
  originalMessage: string
  supportResponse: string
  conversationHistory: SupportTicketMessage[]
}

export interface SupportRequestFormState {
  fullName: string
  studentIdOrReference: string
  emailAddress: string
  category: SupportTicketCategory | ''
  subject: string
  description: string
  attachmentFileName: string
}

/* Student Portal Application Status Tracking Page Interfaces */
export type ApplicationTrackingScenario =
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'Need Correction'
  | 'Resubmitted'
  | 'Approved'
  | 'Rejected'

export type ApplicationTimelineVisualState =
  | 'Completed'
  | 'In Progress'
  | 'Pending'
  | 'Need Correction'
  | 'Approved'
  | 'Rejected'

export interface ApplicationTimelineStepItem {
  stepNumber: number
  title: string
  description: string
  statusLabel: string
  visualState: ApplicationTimelineVisualState
  dateNote?: string
}

export interface ApplicationHistoryLogItem {
  id: string
  dateTime: string
  activity: string
  updatedBy: string
  description: string
}

export interface ApplicationStatusTrackingPageData {
  // 3. Page Header
  pageTitle: string
  pageSubtitle: string

  // 4. Application Summary Card
  summary: {
    applicationReference: string
    applicantName: string
    academicYear: string
    selectedFaculty: string
    selectedMajor: string
    submissionDate: string
    currentStatus: ApplicationTrackingScenario
  }

  // 5. Application Progress Timeline
  timelineSteps: ApplicationTimelineStepItem[]

  // 6. Officer Feedback & Required Corrections
  officerFeedback: {
    hasCorrectionRequest: boolean
    feedbackMessage: string
    correctionReason: string
    requiredDocumentOrInfo: string
    correctionDeadline: string
    noFeedbackMessage: string
    uploadedReplacementFileName: string
  }

  // 7. Application History
  historyLogs: ApplicationHistoryLogItem[]
}

/* Admission Officer Staff Administration Dashboard Interfaces */
export type OfficerNavId =
  | 'dashboard'
  | 'applications'
  | 'document-verification'
  | 'admission-decisions'
  | 'examinations'
  | 'support-tickets'
  | 'notifications'
  | 'my-profile'
  | 'student-directory'
  | 'reports'
  | 'admin-users'
  | 'admin-programs'
  | 'admin-settings'
  | 'admin-audit'

export type OfficerDashboardInteractionState =
  | 'default'
  | 'loading'
  | 'empty-applications'
  | 'no-pending-tasks'
  | 'filtered-table'
  | 'notification-dropdown'
  | 'profile-dropdown'

export interface OfficerSidebarItem {
  id: OfficerNavId
  label: string
  badge?: string
}

export interface OfficerStatCardItem {
  id: string
  label: string
  value: string
  trendText: string
  icon: 'total' | 'pending' | 'correction' | 'approved'
  accentTone: 'burgundy' | 'amber' | 'orange' | 'green'
}

export interface OfficerStatusDistributionItem {
  status: 'Draft' | 'Submitted' | 'Under Review' | 'Need Correction' | 'Approved' | 'Rejected'
  count: number
  percentage: number
  colorHex: string
}

export interface OfficerMonthlySubmissionPoint {
  month: string
  count: number
}

export interface OfficerFacultyApplicantBar {
  facultyName: string
  shortName: string
  applicants: number
  maxScale: number
}

export type OfficerApplicationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Need Correction'
  | 'Approved'
  | 'Rejected'

export interface OfficerApplicationRecord {
  id: string
  applicationId: string
  studentName: string
  studentNameKhmer: string
  faculty: string
  major: string
  submissionDate: string
  submissionSortKey: string
  status: OfficerApplicationStatus
  maskedNationalId: string
  bacIIGrade: string
  assignedReviewer: string
}

export interface OfficerPendingTaskItem {
  id: string
  title: string
  pendingCount: number
  priority: 'Urgent' | 'High' | 'Medium'
  targetModule: OfficerNavId
}

export interface OfficerActivityFeedItem {
  id: string
  activityType:
    | 'Application reviewed'
    | 'Document verified'
    | 'Correction requested'
    | 'Application approved'
    | 'Application rejected'
  description: string
  dateTime: string
  officerResponsible: string
}

export interface OfficerNotificationDropdownItem {
  id: string
  title: string
  timestamp: string
  unread: boolean
}

/* Admission Officer Application Management Page Interfaces */
export type OfficerManagementInteractionState =
  | 'default'
  | 'search-filtered'
  | 'bulk-selected'
  | 'detail-drawer'
  | 'no-results'
  | 'loading'
  | 'permission-denied'
  | 'confirm-dialog'
  | 'action-success'

export type OfficerManagedAppStatus =
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'Need Correction'
  | 'Resubmitted'
  | 'Approved'
  | 'Rejected'

export interface OfficerSubmittedDocItem {
  id: string
  documentName: string
  fileType: 'PDF' | 'JPG' | 'PNG'
  uploadDate: string
  verificationStatus: 'Verified' | 'Pending Review' | 'Correction Needed'
}

export interface OfficerManagedApplicationRecord {
  id: string
  applicationId: string
  studentName: string
  studentNameKhmer: string
  gender: 'Male' | 'Female'
  dateOfBirth: string
  email: string
  phoneNumber: string
  address: string
  previousSchool: string
  graduationYear: string
  previousQualification: string
  gpaOrGrade: string
  academicYear: string
  faculty: string
  major: string
  submissionDate: string
  submissionSortKey: string
  status: OfficerManagedAppStatus
  assignedOfficer: string
  examCode?: string
  paymentMethod?: string
  paymentReference?: string
  paymentStatus?: string
  submittedDocuments: OfficerSubmittedDocItem[]
  applicationHistory: Array<{
    dateTime: string
    activity: string
    actor: string
  }>
}

/* Admission Officer Application Review Details Page Interfaces */
export type OfficerReviewTabId =
  | 'personal'
  | 'academic'
  | 'faculty-major'
  | 'documents'
  | 'summary'
  | 'all'

export type OfficerSectionReviewState =
  | 'Verified'
  | 'Needs Correction'
  | 'Not Reviewed'

export type OfficerDocumentVerifyState =
  | 'Verified'
  | 'Rejected'
  | 'Needs Replacement'
  | 'Pending Review'

export type OfficerReviewInteractionState =
  | 'initial'
  | 'personal-verified'
  | 'doc-rejected'
  | 'doc-replacement'
  | 'correction-modal'
  | 'saved-success'
  | 'confirm-dialog'
  | 'completed-readonly'

export interface OfficerReviewDocumentItem {
  id: string
  documentName: string
  fileFormat: 'PDF' | 'JPG' | 'PNG'
  fileSize: string
  uploadDate: string
  status: OfficerDocumentVerifyState
  officerComment: string
  required: boolean
}

export interface OfficerCorrectionRequestFormState {
  category: 'Personal Information' | 'Academic Background' | 'Faculty & Major' | 'Documents'
  selectedFieldOrDocument: string
  issueExplanation: string
  requiredCorrection: string
  optionalDeadline: string
}

export interface OfficerApplicationReviewData {
  applicationReference: string
  currentStatus: 'Under Review' | 'Needs Correction' | 'Review Completed'
  assignedOfficer: string

  // 4. Applicant Overview
  overview: {
    fullName: string
    fullNameKhmer: string
    applicationId: string
    emailAddress: string
    phoneNumber: string
    gender: string
    dateOfBirth: string
    submissionDate: string
    academicYear: string
  }

  // 6. Personal Information Review
  personalInfo: {
    fullNameEnglish: string
    fullNameKhmer: string
    gender: string
    dateOfBirth: string
    nationality: string
    emailAddress: string
    phoneNumber: string
    currentAddress: string
    provinceCity: string
    district: string
    commune: string
    identitySectionStatus: OfficerSectionReviewState
    contactSectionStatus: OfficerSectionReviewState
    officerComment: string
  }

  // 7. Academic Background Review
  academicBackground: {
    previousSchoolName: string
    graduationYear: string
    previousQualification: string
    gpaOrGrade: string
    certificateInfo: string
    sectionStatus: OfficerSectionReviewState
    reviewComment: string
  }

  // 8. Faculty & Major Review
  facultyMajor: {
    selectedFaculty: string
    selectedMajor: string
    academicYear: string
    programRequirements: string
    eligibilityInfo: string
    isEligibleForNextStage: boolean
    sectionStatus: OfficerSectionReviewState
    reviewComment: string
  }

  // 9. Document Review Section
  documents: OfficerReviewDocumentItem[]

  // 10. Review Summary
  internalReviewNotes: string
  reviewCompletedDeclaration: boolean

  // Audit Trail
  auditTrail: Array<{
    timestamp: string
    action: string
    officer: string
  }>
}

/* Admission Officer Document Verification Management Page Interfaces */
export type DocVerificationStatus = 'Pending' | 'Verified' | 'Rejected' | 'Needs Replacement'

export type DocVerificationType =
  | 'High School Certificate'
  | 'National ID / Passport'
  | 'Student Photograph'
  | 'Birth Certificate'
  | 'Application Fee Payment Slip'
  | 'Other Supporting Documents'

export type DocVerificationInteractionState =
  | 'default'
  | 'filtered'
  | 'pending'
  | 'verified'
  | 'rejected'
  | 'replacement'
  | 'preview'
  | 'confirm'
  | 'success'
  | 'empty'
  | 'loading'

export interface DocVerificationHistoryEntry {
  id: string
  action: string
  previousStatus: DocVerificationStatus | '—'
  newStatus: DocVerificationStatus
  officerName: string
  dateTime: string
  comment: string
}

export interface DocVerificationRecord {
  id: string
  applicationId: string
  studentName: string
  faculty: string
  documentType: DocVerificationType
  documentName: string
  fileName: string
  fileType: 'PDF' | 'JPG' | 'PNG' | 'DOCX'
  fileSize: string
  pageCount: number
  uploadDate: string
  uploadSortKey: string
  status: DocVerificationStatus
  assignedOfficer: string
  markedReviewed: boolean
  studentVisibleFeedback: string
  history: DocVerificationHistoryEntry[]
}

export interface DocVerificationDecisionForm {
  decision: 'Verified' | 'Rejected' | 'Needs Replacement' | ''
  internalComment: string
  reason: string
  requiredStudentAction: string
  correctionDeadline: string
  hasReviewedDocument: boolean
}


















