export function useSession() {
  const state = useState<any>('session', () => null)
  async function refresh() {
    try { state.value = await useApi()('/me') } catch { state.value = null }
    return state.value
  }
  return { state, refresh }
}
