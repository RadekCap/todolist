import { describe, expect, it, vi } from 'vitest'
import { checkProductionSchema, readProductionConfig } from '../../scripts/check-production-schema.mjs'

describe('production schema deployment check', () => {
    it('reads the same production connection used by the app', () => {
        const config = readProductionConfig(`
            const supabaseUrl = config.supabaseUrl || 'https://example.supabase.co'
            const supabaseKey = config.supabaseKey || 'anon-key'
        `)
        expect(config).toEqual({ url: 'https://example.supabase.co', key: 'anon-key' })
        expect(() => readProductionConfig('')).toThrow('Could not read the production Supabase URL')
    })

    it('accepts an accessible checklist table', async () => {
        const fetchRequest = vi.fn().mockResolvedValue({ ok: true, status: 200 })
        await checkProductionSchema({ url: 'https://example.supabase.co', key: 'anon-key' }, fetchRequest)
        expect(fetchRequest).toHaveBeenCalledWith(
            new URL('https://example.supabase.co/rest/v1/todo_checklist_items?select=id&limit=0'),
            expect.objectContaining({ headers: { apikey: 'anon-key', Authorization: 'Bearer anon-key' } })
        )
    })

    it('blocks deployment when the table is unavailable', async () => {
        const fetchRequest = vi.fn().mockResolvedValue({ ok: false, status: 404 })
        await expect(checkProductionSchema({ url: 'https://example.supabase.co', key: 'anon-key' }, fetchRequest))
            .rejects.toThrow('HTTP 404')
    })
})
