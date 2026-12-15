import { ref } from 'vue'
import { clearOfficerDashboardCache } from '../services/officerApplicationService'

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'urs_officer_sidebar_collapsed'

function getInitialSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export const officerGlobalSearchQuery = ref('')
export const officerHeaderRefreshTick = ref(0)
export const officerSidebarCollapsed = ref<boolean>(getInitialSidebarCollapsed())

export function setOfficerSidebarCollapsed(collapsed: boolean): void {
  officerSidebarCollapsed.value = collapsed
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(collapsed))
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function toggleOfficerSidebarCollapsed(): void {
  setOfficerSidebarCollapsed(!officerSidebarCollapsed.value)
}

export function triggerOfficerHeaderRefresh(): void {
  clearOfficerDashboardCache()
  officerHeaderRefreshTick.value += 1
}
