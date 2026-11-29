/**
 * Supabase's free plan pauses a project after 7 days without activity
 * (e.g. school holidays). This runs once a day and makes one tiny database
 * query so English Bite never goes to sleep.
 */
import type { Config } from '@netlify/functions'

export default async () => {
  const url = Netlify.env.get('VITE_SUPABASE_URL')
  const key = Netlify.env.get('VITE_SUPABASE_PUBLISHABLE_KEY')
  if (!url || !key) {
    console.error('keep-alive: Supabase settings missing')
    return
  }
  // A real (cheap) query; row-level security returns an empty list to anonymous callers.
  const res = await fetch(`${url}/rest/v1/lessons?select=id&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  console.log(`keep-alive: Supabase answered ${res.status}`)
}

export const config: Config = {
  // every day at 06:00 UTC (07:00 in Spain in winter, 08:00 in summer)
  schedule: '0 6 * * *',
}
