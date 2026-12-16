import "server-only"

import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import path from "node:path"

/*
 * Some sources only publish their latest entries: the exchange lists one day of
 * big trades, and news feeds go back a few days. This keeps what we've seen in
 * a file, so that the history grows for as long as the app is used.
 */

const DIRECTORY = path.join(/* turbopackIgnore: true */ process.cwd(), ".data")

interface ArchiveOptions<T> {
  getId: (item: T) => string
  /** Unix seconds. */
  getTime: (item: T) => number
  maxAgeDays: number
}

/** One at a time, so that writers don't undo each other's work. */
let queue: Promise<unknown> = Promise.resolve()

/** Adds the items to an archive, and returns all of it with the newest first. */
export function addToArchive<T>(
  name: string,
  items: T[],
  options: ArchiveOptions<T>
): Promise<T[]> {
  const result = queue.then(() => merge(name, items, options))
  queue = result.catch(() => undefined)
  return result
}

async function merge<T>(
  name: string,
  items: T[],
  { getId, getTime, maxAgeDays }: ArchiveOptions<T>
) {
  const file = path.join(DIRECTORY, `${name}.json`)
  const oldest = Date.now() / 1000 - maxAgeDays * 24 * 60 * 60
  const known = await read<T>(file)
  // Later entries win, so that corrections replace what they correct.
  const merged = [
    ...new Map(
      [...known, ...items].map((item) => [getId(item), item])
    ).values(),
  ]
    .filter((item) => getTime(item) >= oldest)
    .sort((a, b) => getTime(b) - getTime(a))

  try {
    await mkdir(DIRECTORY, { recursive: true })
    // Never leaves a half-written file behind.
    await writeFile(`${file}.tmp`, JSON.stringify(merged))
    await rename(`${file}.tmp`, file)
  } catch (error) {
    // Some hosts have no disk to write to. The latest entries still work.
    console.error(error)
  }
  return merged
}

async function read<T>(file: string): Promise<T[]> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T[]
  } catch (error) {
    // There's nothing to read the first time.
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error(error)
    return []
  }
}
