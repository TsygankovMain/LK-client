export function useApi() {
  const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined
  return $fetch.create({ baseURL: '/api', credentials: 'include', headers })
}
