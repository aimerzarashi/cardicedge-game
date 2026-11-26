// 演出の重なりを測る（game#149）。開発の環境（make up）で、見本のプレイヤーが全員 NPC の部屋を作って対戦を「通常」の速さで見て、
// 再生が出来事を当てた時刻（画面の枠の data-played-revision）と、そのあいだに動いていた CSS の動き（document.getAnimations()。
// 繰り返す動きは除く）を記録し、出来事の種類ごとに、次の出来事を当てるまでに動いた動きと、次の出来事を当てた時点でまだ動いて
// いた動き（次へ持ち越した動き）を数える。名札の数え上げ（count-up.tsx）は requestAnimationFrame で動かすので、ここには出ない
import { chromium } from "@playwright/test";

const board = process.env.BOARD ?? "チュートリアル";
const watchMs = Number(process.env.WATCH_SECONDS ?? 120) * 1000;
const mindsets = (
  process.env.MINDSETS ?? "バランス,侵略型,育成型,バランス"
).split(",");
const speed = process.env.SPEED ?? "normal";
const SAME_COMMIT_MS = 50;

const browser = await chromium.connect(process.env.PLAYWRIGHT_WS_ENDPOINT);
const page = await browser.newPage({
  baseURL: process.env.PLAYWRIGHT_BASE_URL,
  viewport: { width: 1280, height: 800 },
});
page.setDefaultTimeout(20_000);
await page.goto("/login");
await page.getByLabel("メールアドレス").fill("player@example.com");
await page.getByLabel("パスワード").fill("player-password");
await page.getByRole("button", { name: "ログインする" }).click();
await page.waitForURL((url) => !url.pathname.startsWith("/login"));
await page.evaluate(
  (value) =>
    localStorage.setItem(
      "diecardomain.match.motionSpeeds",
      JSON.stringify({ mine: value, others: value }),
    ),
  speed,
);
// 測る仕掛けは、対戦の画面を開く前に入れる（始まりの発表の直後から当てるため）
await page.addInitScript(() => {
  const strip = (name) => (name ?? "").replace(/^.*__/, "");
  const ids = new WeakMap();
  let next = 0;
  window.__events = [];
  window.__animations = new Map();
  let observed = null;
  const tick = () => {
    const screen = document.querySelector('[data-testid="match-screen"]');
    if (screen && screen !== observed) {
      observed = screen;
      new MutationObserver(() => {
        window.__events.push({
          at: performance.now(),
          revision: Number(screen.dataset.playedRevision),
          type: (screen.dataset.playedEvent ?? "").replace(
            /^Match|Event$/g,
            "",
          ),
        });
      }).observe(screen, { attributeFilter: ["data-played-revision"] });
    }
    for (const animation of document.getAnimations()) {
      const timing = animation.effect?.getComputedTiming();
      if (!timing || timing.iterations === Number.POSITIVE_INFINITY) continue;
      if (animation.playState !== "running") continue;
      if (animation.startTime === null) continue;
      let id = ids.get(animation);
      if (id === undefined) {
        id = next++;
        ids.set(animation, id);
        const target = animation.effect.target;
        const classes = [...(target?.classList ?? [])].map(strip).join(".");
        const name =
          animation.animationName !== undefined
            ? strip(animation.animationName)
            : `transition:${animation.transitionProperty}`;
        window.__animations.set(id, {
          name: `${classes || target?.tagName}${animation.effect.pseudoElement ?? ""} ${name}`,
          // 始まりと終わりは動き自身の値で取る（フレームの時刻で取ると、同じフレームで当てた出来事より前に始まったように見えた）
          start: animation.startTime,
          end:
            animation.startTime +
            timing.endTime / (animation.playbackRate || 1),
        });
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});

await openRoom();
await page.waitForTimeout(watchMs);
const { events, animations } = await page.evaluate(() => ({
  events: window.__events,
  animations: [...window.__animations.values()],
}));
await browser.close();

// 出来事ごとに、当ててから次を当てるまでに動いた動き（during）と、次を当てた時点でまだ動いていた動き（carried）を数える
const byType = new Map();
for (const [index, event] of events.entries()) {
  const following = events[index + 1];
  if (!following) break;
  const row = byType.get(event.type) ?? {
    count: 0,
    gaps: [],
    during: new Map(),
    carried: new Map(),
    nextTypes: new Map(),
  };
  row.count++;
  row.gaps.push(following.at - event.at);
  row.nextTypes.set(
    following.type,
    (row.nextTypes.get(following.type) ?? 0) + 1,
  );
  for (const animation of animations) {
    // 次の出来事を当てる少し前（SAME_COMMIT_MS）から後に始まった動きは、次の出来事が始めた動きとして数える（当てた時刻は
    // MutationObserver が DOM を変えた後に読むので、同じ描き直しで始まった動きの startTime が数 ms 前になる）
    if (
      animation.start >= event.at &&
      animation.start < following.at - SAME_COMMIT_MS
    ) {
      bump(row.during, animation.name, animation.end - animation.start);
      if (animation.end > following.at + 20) {
        bump(
          row.carried,
          `${animation.name} → ${following.type}`,
          animation.end - following.at,
        );
      }
    }
  }
  byType.set(event.type, row);
}

console.log(
  `## 演出の重なり（${board}・全員 NPC ${mindsets.length} 席・${watchMs / 1000} 秒・速さ ${speed}）\n`,
);
for (const [type, row] of [...byType].sort((a, b) => b[1].count - a[1].count)) {
  const gaps = row.gaps.sort((a, b) => a - b);
  console.log(
    `### ${type}（${row.count} 回。次を当てるまで ${Math.round(gaps[0])}〜${Math.round(gaps.at(-1))}ms。次: ${[...row.nextTypes].map(([name, count]) => `${name} ${count}`).join("・")}）`,
  );
  for (const [name, value] of sortByCount(row.during)) {
    console.log(
      `- 動いた: ${name}（${value.count} 回・最長 ${Math.round(value.max)}ms）`,
    );
  }
  for (const [name, value] of sortByCount(row.carried)) {
    console.log(
      `- 持ち越した: ${name}（${value.count} 回・最長 ${Math.round(value.max)}ms 残り）`,
    );
  }
  console.log("");
}

function bump(map, key, ms) {
  const value = map.get(key) ?? { count: 0, max: 0 };
  value.count++;
  value.max = Math.max(value.max, ms);
  map.set(key, value);
}

function sortByCount(map) {
  return [...map].sort((a, b) => b[1].count - a[1].count);
}

// 全員 NPC の部屋を作り、席と対戦ルールを決めて始め、対戦の画面に移る（measure-render.mjs と同じ）
async function openRoom() {
  await page.goto("/rooms");
  await page.getByLabel("部屋の名前").fill(`重なり-${board}`);
  await page.getByRole("button", { name: "部屋を作る" }).click();
  await page.waitForURL(/\/rooms\/[0-9a-f-]{36}$/);
  await page.getByLabel(/自分も参加する/).uncheck();
  await page.getByLabel(/席の数/).selectOption(String(mindsets.length));
  await page.getByRole("button", { name: "席を決める" }).click();
  const seats = page.getByTestId("seats").getByRole("listitem");
  await seats.nth(mindsets.length - 1).waitFor();
  await page.getByLabel("ボード").selectOption({ label: board });
  await page.getByRole("button", { name: "対戦ルールを決める" }).click();
  await page.getByTestId("match-rules").getByText(board).first().waitFor();
  for (const [index, mindset] of mindsets.entries()) {
    const seat = seats.nth(index);
    await selectFirst(seat.getByLabel("アバター"));
    await selectFirst(seat.getByLabel("デッキ"));
    await seat.getByLabel("思考パターン").selectOption({ label: mindset });
    await seat
      .getByRole("button", { name: `席 ${index + 1} を決める` })
      .click();
    await seat.getByText(mindset).first().waitFor();
  }
  await page.getByRole("button", { name: "公開する" }).click();
  await page.getByRole("button", { name: "準備完了にする" }).click();
  await page.waitForURL(/\/matches\/[0-9a-f-]{36}/, { timeout: 30_000 });
  await page.getByTestId("match-screen").waitFor();
}

async function selectFirst(select) {
  const values = await select
    .locator("option")
    .evaluateAll((options) =>
      options.map((option) => option.value).filter((value) => value),
    );
  if (values.length > 0) await select.selectOption(values[0]);
}
