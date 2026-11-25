import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cachedCourse,
  courseKey,
  prefetchRequests,
  withCourse,
} from "./path-course-cache.ts";

const stop = { x: 2, y: 2 };
const course = (revision: number, count: number, routes = []) => ({
  revision,
  stop,
  through: [],
  tiles: [
    { x: 1, y: 0 },
    { x: 1, y: 1 },
  ],
  count,
  routes,
});

describe("path_course_cache", () => {
  it("the_same_tiles_pressed_in_another_order_share_the_course", () => {
    assert.equal(
      courseKey(3, stop, [
        { x: 1, y: 1 },
        { x: 1, y: 0 },
      ]),
      courseKey(3, stop, [
        { x: 1, y: 0 },
        { x: 1, y: 1 },
      ]),
    );
    const cache = { [courseKey(3, stop, [{ x: 1, y: 0 }])]: course(3, 2) };
    // 読んだときの順ではなく、今の押した順を添えて返す
    assert.deepEqual(
      cachedCourse(cache, 3, { stop, through: [{ x: 1, y: 0 }] })?.through,
      [{ x: 1, y: 0 }],
    );
    assert.equal(
      cachedCourse(cache, 4, { stop, through: [{ x: 1, y: 0 }] }),
      null,
    );
  });

  it("while_narrowing_prefetches_each_lit_tile_not_pressed_yet", () => {
    const current = { stop, through: [{ x: 1, y: 0 }] };
    assert.deepEqual(prefetchRequests(current, course(3, 4), []), [
      {
        stop,
        through: [
          { x: 1, y: 0 },
          { x: 1, y: 1 },
        ],
      },
    ]);
  });

  it("nothing_is_prefetched_once_the_course_is_decided_or_cannot_be_narrowed", () => {
    const current = { stop, through: [] };
    assert.deepEqual(prefetchRequests(current, course(3, 1), []), []);
    assert.deepEqual(prefetchRequests(current, null, []), []);
  });

  it("before_choosing_a_stop_prefetches_the_first_course_of_each_stop", () => {
    const stops = [stop, { x: 0, y: 4 }];
    assert.deepEqual(prefetchRequests(null, null, stops), [
      { stop, through: [] },
      { stop: { x: 0, y: 4 }, through: [] },
    ]);
  });

  it("courses_of_an_older_revision_are_dropped", () => {
    const cache = withCourse({}, "old", course(3, 2));
    assert.deepEqual(Object.keys(withCourse(cache, "new", course(4, 2))), [
      "new",
    ]);
  });
});
