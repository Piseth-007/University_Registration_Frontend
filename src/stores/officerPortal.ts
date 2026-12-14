import { ref } from 'vue'
import { clearOfficerDashboardCache } from '../services/officerApplicationService'

export const officerGlobalSearchQuery = ref('')
export const officerHeaderRefreshTick = ref(0)

export function triggerOfficerHeaderRefresh(): void {
  clearOfficerDashboardCache()
  officerHeaderRefreshTick.value += 1
}
