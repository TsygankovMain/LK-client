import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

const url = process.env.DATABASE_URL as string
if (!url) throw new Error('DATABASE_URL is not set')

const queryClient = postgres(url)
export const db = drizzle(queryClient, { schema })
export { schema }
