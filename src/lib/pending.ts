/** Work a picture is waiting for — photos, textures. An export holds each
 *  page until there's none left. */
const pending = new Set<Promise<unknown>>()

export function track<T>(work: Promise<T>): Promise<T> {
    pending.add(work)
    const clear = () => { pending.delete(work) }
    work.then(clear, clear)
    return work
}

export async function settled() {
    while (pending.size) await Promise.allSettled([...pending])
}
