import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const appConfigUrl = new URL('../src/core/supabase.js', import.meta.url)

export function readProductionConfig(source) {
    const url = source.match(/const supabaseUrl = config\.supabaseUrl \|\| '([^']+)'/)?.[1]
    const key = source.match(/const supabaseKey = config\.supabaseKey \|\| '([^']+)'/)?.[1]
    if (!url || !key || new URL(url).protocol !== 'https:') {
        throw new Error('Could not read the production Supabase URL and anonymous key from src/core/supabase.js')
    }
    return { url, key }
}

export async function checkProductionSchema({ url, key }, fetchRequest = fetch) {
    // RLS returns an empty result to anonymous users. PostgREST still returns
    // 404/PGRST205 when a required table is absent from its schema cache.
    const endpoint = new URL('/rest/v1/todo_checklist_items?select=id&limit=0', url)
    const response = await fetchRequest(endpoint, {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(10000)
    })
    if (!response.ok) {
        throw new Error(`Production Supabase checklist table is unavailable (HTTP ${response.status})`)
    }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        const source = await readFile(appConfigUrl, 'utf8')
        await checkProductionSchema(readProductionConfig(source))
        console.log('Production Supabase checklist table is available')
    } catch (error) {
        console.error(`Deployment blocked: ${error.message}`)
        process.exitCode = 1
    }
}
