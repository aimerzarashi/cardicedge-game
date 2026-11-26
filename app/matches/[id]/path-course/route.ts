import { callCore } from "@/lib/core";
import { matchPathCourseQuery } from "../../operations";

// 分かれ道で止まるマスと押したマスから、core が狭めたコースを読む（盤面のマスを押すたびに画面が呼ぶ。core#204）。
// stop=x,y と、押したマスごとの through=x,y で渡す。読むだけなので Server Action にしない（read-route.ts。game#149）
export async function GET(
  request: Request,
  context: RouteContext<"/matches/[id]/path-course">,
) {
  const { id } = await context.params;
  const params = new URL(request.url).searchParams;
  const stop = point(params.get("stop"));
  const through = params.getAll("through").map(point);
  if (!stop || !through.every((value) => value !== null)) {
    return Response.json(null, { status: 400, headers: NO_STORE });
  }
  const result = await callCore(matchPathCourseQuery, { id, stop, through });
  if (!result.ok) {
    return Response.json(null, { status: 503, headers: NO_STORE });
  }
  const course = result.data.matchPathCourse;
  if (course.__typename !== "MatchPathCourse") {
    return Response.json(null, { status: 404, headers: NO_STORE });
  }
  const { revision, tiles, count, routes } = course;
  return Response.json(
    { revision, tiles, count, routes },
    { headers: NO_STORE },
  );
}

const NO_STORE = { "Cache-Control": "no-store" };

// 位置の形（「x,y」の整数 2 つ）だけを確かめる。選べるかは core が決める
function point(value: string | null): { x: number; y: number } | null {
  const match = value?.match(/^(-?\d+),(-?\d+)$/);
  return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
}
