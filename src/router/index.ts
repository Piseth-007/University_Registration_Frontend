import { computed, defineAsyncComponent, ref, type Component } from 'vue'
import { scrollToSection } from '../utils/helpers'
import { t } from '../i18n'
import {
  authUser,
  getDefaultRouteForUser,
  isAuthenticated,
  logoutWithApi,
  userRoleName,
} from '../stores/auth'

const AdminPanelView = defineAsyncComponent(() => import('../views/AdminPanelView.vue'))

const HomeView = defineAsyncComponent(() => import('../views/HomeView.vue'))
const AboutUniversityView = defineAsyncComponent(() => import('../views/AboutUniversityView.vue'))
const AcademicBackgroundView = defineAsyncComponent(() => import('../views/AcademicBackgroundView.vue'))
const ApplicationStatusView = defineAsyncComponent(() => import('../views/ApplicationStatusView.vue'))
const ProgramsView = defineAsyncComponent(() => import('../views/ProgramsView.vue'))
const NewsView = defineAsyncComponent(() => import('../views/NewsView.vue'))
const ContactView = defineAsyncComponent(() => import('../views/ContactView.vue'))
const ApplyView = defineAsyncComponent(() => import('../views/ApplyView.vue'))
const DocumentUploadView = defineAsyncComponent(() => import('../views/DocumentUploadView.vue'))
const ExaminationResultsView = defineAsyncComponent(() => import('../views/ExaminationResultsView.vue'))
const ExaminationView = defineAsyncComponent(() => import('../views/ExaminationView.vue'))
const FacultyMajorView = defineAsyncComponent(() => import('../views/FacultyMajorView.vue'))
const GoogleCallbackView = defineAsyncComponent(() => import('../views/GoogleCallbackView.vue'))
const HelpSupportView = defineAsyncComponent(() => import('../views/HelpSupportView.vue'))
const LoginView = defineAsyncComponent(() => import('../views/LoginView.vue'))
const MyProfileView = defineAsyncComponent(() => import('../views/MyProfileView.vue'))
const NotificationsView = defineAsyncComponent(() => import('../views/NotificationsView.vue'))
const OfficerApplicationDetailView = defineAsyncComponent(
  () => import('../views/OfficerApplicationDetailView.vue'),
)
const OfficerApplicationManagementView = defineAsyncComponent(
  () => import('../views/OfficerApplicationManagementView.vue'),
)
const OfficerDashboardView = defineAsyncComponent(() => import('../views/OfficerDashboardView.vue'))
const OfficerDocumentVerificationView = defineAsyncComponent(
  () => import('../views/OfficerDocumentVerificationView.vue'),
)
const OfficerAdmissionDecisionsView = defineAsyncComponent(
  () => import('../views/OfficerAdmissionDecisionsView.vue'),
)
const OfficerNotificationsView = defineAsyncComponent(
  () => import('../views/OfficerNotificationsView.vue'),
)
const OfficerProfileView = defineAsyncComponent(() => import('../views/OfficerProfileView.vue'))
const PersonalInformationView = defineAsyncComponent(() => import('../views/PersonalInformationView.vue'))
const ResultsView = defineAsyncComponent(() => import('../views/ResultsView.vue'))
const ReviewSubmitView = defineAsyncComponent(() => import('../views/ReviewSubmitView.vue'))

export interface RouteRecord {
  path: string
  name: string
  title: string
  component: Component
  requiresAuth?: boolean
  allowedRoles?: Array<'admin' | 'staff' | 'student'>
}

export const isStudentAuthenticated = isAuthenticated

export const authenticatedStudentEmail = computed<string>(
  () => authUser.value?.email || '',
)

export function loginStudentSession(): void {
  navigateTo(getDefaultRouteForUser(authUser.value))
}

export async function logoutStudentSession(): Promise<void> {
  await logoutWithApi()
  navigateTo('/login')
}

/**
 * Navigates to the user's portal dashboard if already logged in,
 * or to the Student Login page (/login) if authentication is required first.
 */
export function navigateToStudentPortal(): void {
  if (isStudentAuthenticated.value) {
    navigateTo(getDefaultRouteForUser(authUser.value))
  } else {
    navigateTo('/login')
  }
}

export const routes: RouteRecord[] = [
  {
    path: '/',
    name: 'home',
    title: 'Royal University of Phnom Penh — Office of Admissions & Registration',
    component: HomeView,
  },
  {
    path: '/about',
    name: 'about',
    title: 'About Our University — Royal University of Phnom Penh',
    component: AboutUniversityView,
  },
  {
    path: '/programs',
    name: 'programs',
    title: 'Faculties & Academic Programs — Royal University of Phnom Penh',
    component: ProgramsView,
  },
  {
    path: '/news',
    name: 'news',
    title: 'News & Announcements — Royal University of Phnom Penh',
    component: NewsView,
  },
  {
    path: '/contact',
    name: 'contact',
    title: 'Contact Us — Royal University of Phnom Penh',
    component: ContactView,
  },
  {
    path: '/apply',
    name: 'apply',
    title: 'Apply for Admission — Royal University of Phnom Penh',
    component: ApplyView,
  },
  {
    path: '/login',
    name: 'login',
    title: 'Student Portal Login — University Registration System',
    component: LoginView,
  },
  {
    path: '/register',
    name: 'register',
    title: 'Create Student Account — University Registration System',
    component: LoginView,
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    title: 'Reset Your Password — University Registration System',
    component: LoginView,
  },
  {
    path: '/auth/google/callback',
    name: 'google-callback',
    title: 'Google Sign-In — University Registration System',
    component: GoogleCallbackView,
  },
  {
    path: '/dashboard',
    name: 'dashboard',
    title: 'Complete Your Application — University Registration System',
    component: PersonalInformationView,
    requiresAuth: true,
  },
  {
    path: '/my-application',
    name: 'my-application',
    title: 'My Application — University Registration System',
    component: ReviewSubmitView,
    requiresAuth: true,
  },
  {
    path: '/application-status',
    name: 'application-status',
    title: 'Application Status Tracking — University Registration System',
    component: ApplicationStatusView,
    requiresAuth: true,
  },
  {
    path: '/personal-information',
    name: 'personal-information',
    title: 'Personal Information — University Registration System',
    component: PersonalInformationView,
    requiresAuth: true,
  },
  {
    path: '/academic-background',
    name: 'academic-background',
    title: 'Academic Background — University Registration System',
    component: AcademicBackgroundView,
    requiresAuth: true,
  },
  {
    path: '/faculty-major',
    name: 'faculty-major',
    title: 'Faculty & Major Selection — University Registration System',
    component: FacultyMajorView,
    requiresAuth: true,
  },
  {
    path: '/documents',
    name: 'documents',
    title: 'Document Upload — University Registration System',
    component: DocumentUploadView,
    requiresAuth: true,
  },
  {
    path: '/review-submit',
    name: 'review-submit',
    title: 'Review & Submit Application — University Registration System',
    component: ReviewSubmitView,
    requiresAuth: true,
  },
  {
    path: '/examination',
    name: 'examination',
    title: 'Entrance Examination — University Registration System',
    component: ExaminationView,
    requiresAuth: true,
  },
  {
    path: '/examination-results',
    name: 'examination-results',
    title: 'Examination Results — University Registration System',
    component: ExaminationResultsView,
    requiresAuth: true,
  },
  {
    path: '/notifications',
    name: 'notifications',
    title: 'Notifications — University Registration System',
    component: NotificationsView,
    requiresAuth: true,
  },
  {
    path: '/my-profile',
    name: 'my-profile',
    title: 'My Profile & Settings — University Registration System',
    component: MyProfileView,
    requiresAuth: true,
  },
  {
    path: '/help-support',
    name: 'help-support',
    title: 'Help & Support — University Registration System',
    component: HelpSupportView,
    requiresAuth: true,
  },
  {
    path: '/officer-dashboard',
    name: 'officer-dashboard',
    title: 'Admission Officer Dashboard — University Registration System',
    component: OfficerDashboardView,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-applications',
    name: 'officer-applications',
    title: 'Application Management — University Registration System',
    component: OfficerApplicationManagementView,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-application-detail',
    name: 'officer-application-detail',
    title: 'Application Review Detail — University Registration System',
    component: OfficerApplicationDetailView,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-documents',
    name: 'officer-documents',
    title: 'Document Verification — University Registration System',
    component: OfficerDocumentVerificationView,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-decisions',
    name: 'officer-decisions',
    title: 'Admission Decisions — University Registration System',
    component: OfficerAdmissionDecisionsView,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-notifications',
    name: 'officer-notifications',
    title: 'Staff Notifications — University Registration System',
    component: OfficerNotificationsView,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-profile',
    name: 'officer-profile',
    title: 'Officer Profile — University Registration System',
    component: OfficerProfileView,
    allowedRoles: ['staff'],
  },
  {
    path: '/admin/programs',
    name: 'admin-programs',
    title: 'Faculties & Majors Administration — University Registration System',
    component: AdminPanelView,
    requiresAuth: true,
    allowedRoles: ['admin'],
  },
  {
    path: '/admin/users',
    name: 'admin-users',
    title: 'Staff & Student Users — University Registration System',
    component: AdminPanelView,
    requiresAuth: true,
    allowedRoles: ['admin'],
  },
  {
    path: '/admin/reports',
    name: 'admin-reports',
    title: 'University Reports — University Registration System',
    component: AdminPanelView,
    requiresAuth: true,
    allowedRoles: ['admin'],
  },
  {
    path: '/admin/settings',
    name: 'admin-settings',
    title: 'Intake & Result Publishing — University Registration System',
    component: AdminPanelView,
    requiresAuth: true,
    allowedRoles: ['admin'],
  },
  {
    path: '/admin/audit',
    name: 'admin-audit',
    title: 'System Audit Logs — University Registration System',
    component: AdminPanelView,
    requiresAuth: true,
    allowedRoles: ['admin'],
  },
  {
    path: '/results',
    name: 'results',
    title: 'Examination & Admission Results — Royal University of Phnom Penh',
    component: ResultsView,
  },
]

function resolveAuthorizedPath(rawPath: string): string {
  const matched = routes.find((r) => r.path === rawPath)
  if (matched?.requiresAuth && !isStudentAuthenticated.value) {
    return '/login'
  }
  if (
    matched?.allowedRoles &&
    isStudentAuthenticated.value &&
    !matched.allowedRoles.includes(userRoleName.value as 'admin' | 'staff' | 'student')
  ) {
    return getDefaultRouteForUser(authUser.value)
  }
  return rawPath
}

const initialRawPath =
  typeof window !== 'undefined' ? window.location.pathname || '/' : '/'
const initialPath = resolveAuthorizedPath(initialRawPath)

if (typeof window !== 'undefined' && initialPath !== initialRawPath) {
  window.history.replaceState({}, '', initialPath)
}

const currentPath = ref<string>(initialPath)
const currentQuery = ref<string>(
  typeof window !== 'undefined' ? window.location.search || '' : '',
)
const currentHash = ref<string>(
  typeof window !== 'undefined' ? window.location.hash || '' : '',
)

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    const requestedPath = window.location.pathname || '/'
    const allowedPath = resolveAuthorizedPath(requestedPath)
    if (allowedPath !== requestedPath) {
      window.history.replaceState({}, '', allowedPath)
    }
    currentPath.value = allowedPath
    currentQuery.value = window.location.search || ''
    currentHash.value = window.location.hash || ''
  })
}

export function navigateTo(target: string): void {
  if (typeof window === 'undefined') return

  // Pure hash anchor on Home page
  if (target.startsWith('#')) {
    if (currentPath.value !== '/') {
      window.history.pushState({}, '', `/${target}`)
      currentPath.value = '/'
      currentQuery.value = ''
      currentHash.value = target
      setTimeout(() => scrollToSection(target), 60)
    } else {
      window.history.pushState({}, '', target)
      currentHash.value = target
      scrollToSection(target)
    }
    return
  }

  const [beforeHash, hashPart] = target.split('#')
  const [pathPart, queryPart] = (beforeHash || '/').split('?')
  const requestedPath = pathPart || '/'
  const normalizedPath = resolveAuthorizedPath(requestedPath)
  const normalizedQuery = normalizedPath === requestedPath && queryPart ? `?${queryPart}` : ''
  const normalizedHash = normalizedPath === requestedPath && hashPart ? `#${hashPart}` : ''

  window.history.pushState({}, '', `${normalizedPath}${normalizedQuery}${normalizedHash}`)
  currentPath.value = normalizedPath
  currentQuery.value = normalizedQuery
  currentHash.value = normalizedHash

  const matched = routes.find((r) => r.path === normalizedPath) ?? routes[0]
  if (matched) {
    ;(document as unknown as { __origTitle?: string }).__origTitle = matched.title
    document.title = t(matched.title)
  }

  if (normalizedHash) {
    setTimeout(() => scrollToSection(normalizedHash), 60)
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

export function useRouter() {
  return {
    routes,
    push: navigateTo,
    goHome: () => navigateTo('/'),
  }
}

export function useRoute() {
  const matchedRoute = computed<RouteRecord>(() => {
    const found = routes.find((r) => r.path === currentPath.value) ?? routes[0]!
    if (found.requiresAuth && !isStudentAuthenticated.value) {
      return routes.find((r) => r.path === '/login') ?? routes[0]!
    }
    if (
      found.allowedRoles &&
      isStudentAuthenticated.value &&
      !found.allowedRoles.includes(userRoleName.value as 'admin' | 'staff' | 'student')
    ) {
      const fallbackPath = getDefaultRouteForUser(authUser.value)
      return routes.find((r) => r.path === fallbackPath) ?? routes[0]!
    }
    return found
  })

  return {
    path: currentPath,
    query: currentQuery,
    hash: currentHash,
    matchedRoute,
  }
}
