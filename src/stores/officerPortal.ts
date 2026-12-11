import { ref } from 'vue'

export const officerGlobalSearchQuery = ref('')
export const officerHeaderRefreshTick = ref(0)

export function triggerOfficerHeaderRefresh(): void {
  officerHeaderRefreshTick.value += 1
}
