import { isSolved, neighbors, tapTile } from '../logic'
import type { Tiles } from '../logic'

/** 테스트용: 가장 짧은 풀이(누를 숫자들). 너비 우선 탐색 */
export function solvePuzzle(start: Tiles, maxDepth = 14): number[] | null {
  if (isSolved(start)) return []
  const seen = new Set<string>([start.join('')])
  let frontier: { tiles: Tiles; path: number[] }[] = [{ tiles: start, path: [] }]
  for (let depth = 0; depth < maxDepth; depth++) {
    const nextFrontier: typeof frontier = []
    for (const { tiles, path } of frontier) {
      for (const i of neighbors(tiles.indexOf(0))) {
        const moved = tapTile(tiles, i)
        const key = moved.join('')
        if (seen.has(key)) continue
        seen.add(key)
        const nextPath = [...path, tiles[i]]
        if (isSolved(moved)) return nextPath
        nextFrontier.push({ tiles: moved, path: nextPath })
      }
    }
    frontier = nextFrontier
  }
  return null
}
