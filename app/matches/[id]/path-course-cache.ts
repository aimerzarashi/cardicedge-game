import type { PathCourse } from "./targeting.ts";

// 分かれ道で読んだコースを、止まるマスと押したマスの組ごとに覚えておく（押すたびに core まで往復すると、待つ間に盤面の光が消えて
// もたついたため。2026-11-24 オーナー。core#204）。押したマスは順を問わずに狭めるので、組は順を問わない

type Position = { x: number; y: number };

export type CachedCourse = PathCourse & { revision: number };

export type CourseRequest = { stop: Position; through: Position[] };

// 版・止まるマス・押したマス（順を問わない）から作る、覚えておく場所の名前
export function courseKey(
  revision: number,
  stop: Position,
  through: Position[],
): string {
  const sorted = [...through].sort((a, b) => a.y - b.y || a.x - b.x);
  return JSON.stringify([
    revision,
    [stop.x, stop.y],
    sorted.map(({ x, y }) => [x, y]),
  ]);
}

// 今の選び方のコース。読んだときの押した順ではなく、今の押した順を添える（選び方と見比べるため）
export function cachedCourse(
  cache: Record<string, CachedCourse>,
  revision: number,
  request: CourseRequest,
): CachedCourse | null {
  const found = cache[courseKey(revision, request.stop, request.through)];
  return found ? { ...found, through: request.through } : null;
}

// 先に読んでおく組。今のコースを狭めている間は、光っているマスをそれぞれ押した後。止まるマスを選ぶ段では、止まるマスごとの最初
export function prefetchRequests(
  current: CourseRequest | null,
  course: CachedCourse | null,
  stops: Position[],
): CourseRequest[] {
  if (current === null) {
    return stops.map((stop) => ({ stop, through: [] }));
  }
  if (!course || course.count <= 1 || course.routes.length > 0) return [];
  return course.tiles
    .filter(
      (tile) => !current.through.some((pressed) => samePosition(pressed, tile)),
    )
    .map((tile) => ({
      stop: current.stop,
      through: [...current.through, tile],
    }));
}

// 版が進んだら、前の版で読んだものは捨てる
export function withCourse(
  cache: Record<string, CachedCourse>,
  key: string,
  course: CachedCourse,
): Record<string, CachedCourse> {
  const kept = Object.fromEntries(
    Object.entries(cache).filter(
      ([, value]) => value.revision === course.revision,
    ),
  );
  return { ...kept, [key]: course };
}

function samePosition(a: Position, b: Position): boolean {
  return a.x === b.x && a.y === b.y;
}
