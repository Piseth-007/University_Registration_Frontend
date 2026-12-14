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

import OfficerAdmissionDecisionsView from '../views/OfficerAdmissionDecisionsView.vue'
import OfficerApplicationDetailView from '../views/OfficerApplicationDetailView.vue'
import OfficerApplicationManagementView from '../views/OfficerApplicationManagementView.vue'
import OfficerDashboardView from '../views/OfficerDashboardView.vue'
import OfficerExaminationsView from '../views/OfficerExaminationsView.vue'
import OfficerNotificationsView from '../views/OfficerNotificationsView.vue'
import OfficerProfileView from '../views/OfficerProfileView.vue'
import OfficerSupportTicketsView from '../views/OfficerSupportTicketsView.vue'

const AdminPanelView = defineAsyncComponent(() => import('../views/AdminPanelView.vue'))
const GoogleCallbackView = defineAsyncComponent(() => import('../views/GoogleCallbackView.vue'))
const HelpSupportView = defineAsyncComponent(() => import('../views/HelpSupportView.vue'))
const LoginView = defineAsyncComponent(() => import('../views/LoginView.vue'))
const MyProfileView = defineAsyncComponent(() => import('../views/MyProfileView.vue'))
const NotificationsView = defineAsyncComponent(() => import('../views/NotificationsView.vue'))
const StudentApplicationPortalView = defineAsyncComponent(
  () => import('../views/StudentApplicationPortalView.vue'),
)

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

export function navigateToStudentPortal(): void {
  if (isStudentAuthenticated.value) {
    navigateTo(getDefaultRouteForUser(authUser.value))
  } else {
    navigateTo('/login')
  }
}

// Legacy public or multi-page student routes now redirect straight to the unified portal
const STUDENT_PORTAL_ALIASES = new Set([
  '/',
  '/about',
  '/programs',
  '/news',
  '/contact',
  '/results',
  '/dashboard',
  '/my-application',
  '/application-status',
  '/personal-information',
  '/academic-background',
  '/faculty-major',
  '/documents',
  '/review-submit',
  '/examination',
  '/examination-results',
])

export const routes: RouteRecord[] = [
  {
    path: '/login',
    name: 'login',
    title: 'Sign In — Online Admission Portal',
    component: LoginView,
  },
  {
    path: '/register',
    name: 'register',
    title: 'Create Account — Online Admission Portal',
    component: LoginView,
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    title: 'Reset Password — Online Admission Portal',
    component: LoginView,
  },
  {
    path: '/auth/google/callback',
    name: 'google-callback',
    title: 'Google Sign-In — Online Admission Portal',
    component: GoogleCallbackView,
  },
  {
    path: '/apply',
    name: 'apply',
    title: 'Online Admission Application — University Portal',
    component: StudentApplicationPortalView,
    requiresAuth: true,
    allowedRoles: ['student'],
  },
  {
    path: '/notifications',
    name: 'notifications',
    title: 'Updates & Exam Notices — University Portal',
    component: NotificationsView,
    requiresAuth: true,
    allowedRoles: ['student'],
  },
  {
    path: '/my-profile',
    name: 'my-profile',
    title: 'Account Settings — University Portal',
    component: MyProfileView,
    requiresAuth: true,
    allowedRoles: ['student'],
  },
  {
    path: '/help-support',
    name: 'help-support',
    title: 'Help & Support — University Portal',
    component: HelpSupportView,
    requiresAuth: true,
    allowedRoles: ['student'],
  },
  {
    path: '/officer-dashboard',
    name: 'officer-dashboard',
    title: 'Admission Officer Dashboard — University Registration System',
    component: OfficerDashboardView,
    requiresAuth: true,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-applications',
    name: 'officer-applications',
    title: 'Application Management — University Registration System',
    component: OfficerApplicationManagementView,
    requiresAuth: true,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-application-detail',
    name: 'officer-application-detail',
    title: 'Application Review Detail — University Registration System',
    component: OfficerApplicationDetailView,
    requiresAuth: true,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-decisions',
    name: 'officer-decisions',
    title: 'Admission Decisions — University Registration System',
    component: OfficerAdmissionDecisionsView,
    requiresAuth: true,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-examinations',
    name: 'officer-examinations',
    title: 'Entrance Examinations — University Registration System',
    component: OfficerExaminationsView,
    requiresAuth: true,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-support',
    name: 'officer-support',
    title: 'Student Support Tickets — University Registration System',
    component: OfficerSupportTicketsView,
    requiresAuth: true,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-notifications',
    name: 'officer-notifications',
    title: 'Staff Notifications — University Registration System',
    component: OfficerNotificationsView,
    requiresAuth: true,
    allowedRoles: ['staff'],
  },
  {
    path: '/officer-profile',
    name: 'officer-profile',
    title: 'Officer Profile — University Registration System',
    component: OfficerProfileView,
    requiresAuth: true,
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
    path: '/admin/profile',
    name: 'admin-profile',
    title: 'Admin Profile — University Registration System',
    component: AdminPanelView,
    requiresAuth: true,
    allowedRoles: ['admin'],
  },
]

function resolveAuthorizedPath(rawPath: string): string {
  const normalizedInput = STUDENT_PORTAL_ALIASES.has(rawPath)
    ? isStudentAuthenticated.value
      ? getDefaultRouteForUser(authUser.value)
      : '/login'
    : rawPath

  if (
    isStudentAuthenticated.value &&
    (normalizedInput === '/login' || normalizedInput === '/register')
  ) {
    return getDefaultRouteForUser(authUser.value)
  }

  const matched = routes.find((r) => r.path === normalizedInput)
  if (!matched) {
    return isStudentAuthenticated.value
      ? getDefaultRouteForUser(authUser.value)
      : '/login'
  }

  if (matched.requiresAuth && !isStudentAuthenticated.value) {
    return '/login'
  }

  if (
    matched.allowedRoles &&
    isStudentAuthenticated.value &&
    !matched.allowedRoles.includes(userRoleName.value as 'admin' | 'staff' | 'student')
  ) {
    return getDefaultRouteForUser(authUser.value)
  }

  return normalizedInput
}

const initialRawPath =
  typeof window !== 'undefined' ? window.location.pathname || '/' : '/'
const initialPath = resolveAuthorizedPath(initialRawPath)

if (typeof window !== 'undefined' && initialPath !== initialRawPath) {
  window.history.replaceState({}, '', initialPath)
}

export type NavigationDirection = 'forward' | 'backward'

const currentPath = ref<string>(initialPath)
const navigationDirection = ref<NavigationDirection>('forward')
let currentHistoryIndex =
  typeof window !== 'undefined' && typeof window.history.state?.__navIdx === 'number'
    ? window.history.state.__navIdx
    : 0

if (typeof window !== 'undefined' && typeof window.history.state?.__navIdx !== 'number') {
  window.history.replaceState({ ...(window.history.state || {}), __navIdx: currentHistoryIndex }, '', window.location.href)
}

function inferDirection(fromPath: string, toPath: string): NavigationDirection {
  if (fromPath === '/officer-application-detail' && toPath === '/officer-applications') {
    return 'backward'
  }
  if (fromPath === '/officer-applications' && toPath === '/officer-application-detail') {
    return 'forward'
  }
  const fromIdx = routes.findIndex((r) => r.path === fromPath)
  const toIdx = routes.findIndex((r) => r.path === toPath)
  if (fromIdx !== -1 && toIdx !== -1 && toIdx < fromIdx) {
    return 'backward'
  }
  return 'forward'
}
const currentQuery = ref<string>(
  typeof window !== 'undefined' ? window.location.search || '' : '',
)
const currentHash = ref<string>(
  typeof window !== 'undefined' ? window.location.hash || '' : '',
)

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', (event: PopStateEvent) => {
    const requestedPath = window.location.pathname || '/'
    const allowedPath = resolveAuthorizedPath(requestedPath)
    const nextIdx =
      typeof event.state?.__navIdx === 'number' ? event.state.__navIdx : currentHistoryIndex - 1
    navigationDirection.value = nextIdx < currentHistoryIndex ? 'backward' : 'forward'
    currentHistoryIndex = nextIdx

    if (allowedPath !== requestedPath) {
      window.history.replaceState({ ...(event.state || {}), __navIdx: currentHistoryIndex }, '', allowedPath)
    }
    currentPath.value = allowedPath
    currentQuery.value = window.location.search || ''
    currentHash.value = window.location.hash || ''
  })
}

export function navigateTo(
  target: string,
  options?: { direction?: NavigationDirection },
): void {
  if (typeof window === 'undefined') return

  if (target.startsWith('#')) {
    currentHistoryIndex += 1
    window.history.pushState({ __navIdx: currentHistoryIndex }, '', target)
    currentHash.value = target
    scrollToSection(target)
    return
  }

  const [beforeHash, hashPart] = target.split('#')
  const [pathPart, queryPart] = (beforeHash || '/').split('?')
  const requestedPath = pathPart || '/'
  const normalizedPath = resolveAuthorizedPath(requestedPath)
  const normalizedQuery = normalizedPath === requestedPath && queryPart ? `?${queryPart}` : ''
  const normalizedHash = normalizedPath === requestedPath && hashPart ? `#${hashPart}` : ''

  navigationDirection.value = options?.direction ?? inferDirection(currentPath.value, normalizedPath)
  currentHistoryIndex += 1
  window.history.pushState(
    { __navIdx: currentHistoryIndex },
    '',
    `${normalizedPath}${normalizedQuery}${normalizedHash}`,
  )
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
    goHome: () => navigateTo('/apply'),
  }
}

export function useRoute() {
  const matchedRoute = computed<RouteRecord>(() => {
    const allowedPath = resolveAuthorizedPath(currentPath.value)
    return routes.find((r) => r.path === allowedPath) ?? routes[0]!
  })

  return {
    path: currentPath,
    query: currentQuery,
    hash: currentHash,
    direction: navigationDirection,
    matchedRoute,
  }
}
