import { expect, test } from "./fixtures";

// 자동 검사에서 배경 판정이 보류되기 쉬운 SVG, 이미지 위 배지, 반투명 셀.
// 캔버스로 브라우저가 계산한 color-mix()와 알파를 sRGB로 합성한다.
const cases = [
  { path: "/crops/strawberry", selector: '[class$="_heroPill"]', onImage: true },
  { path: "/crops", selector: '[class$="_cropCardCategory"]', onImage: true },
  { path: "/start/youth", selector: ".recharts-cartesian-axis-tick-value" },
  { path: "/regions", selector: 'svg[aria-label^="대한민국 지역 지도"] text', map: true },
  { path: "/regions/ranking/methodology", selector: '[class$="_weightCell"]' },
  { path: "/guides/failure-cases", selector: '[class$="_problemText"]' },
  { path: "/guide/track-compare", selector: '[class$="_agencyBadge"]:visible, [class$="_trackAgency"]:visible' },
  { path: "/crops/compare?ids=rice,strawberry,tomato", selector: '[class*="_metricBest"] [class$="_metricLabel"]' },
  { path: "/regions/compare?regions=jeonnam:yeosu,gyeonggi:suwon&tab=suitability&crop=rice", selector: '[class*="_fitMarginal"]' },
];

for (const { path, selector, onImage, map } of cases) {
  test(`${path} 작은 글자의 배경 대비가 4.5:1 이상이다`, async ({ page }) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const labels = page.locator(selector);
    await expect(labels.first()).toBeVisible();

    const minimum = await labels.evaluateAll((elements, options) => {
      if (!elements.length) throw new Error("대비를 측정할 글자가 없습니다");
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      function luminance(layers: string[]) {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 1, 1);
        for (const color of layers) {
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
        }
        const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, (v) => {
          const c = v / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }

      // 기본 상태의 지명은 지도에서 가장 진한 밀도색 위에서도 읽혀야 한다.
      const fills = options.map
        ? Array.from(elements[0].closest("svg")!.querySelectorAll("path"), (p) => getComputedStyle(p).fill)
        : [];
      const darkest = fills
        .map((fill) => ({ fill, light: luminance([fill]) }))
        .sort((a, b) => a.light - b.light)[0]?.fill;
      if (options.map && !darkest) throw new Error("지도 배경을 찾을 수 없습니다");

      return Math.min(...elements.map((el) => {
        const style = getComputedStyle(el);
        const ink = el instanceof SVGElement ? style.fill : style.color;
        // 흰 글자 배지의 최악 조건은 흰 이미지다. 나머지는 실제 조상 배경을 합성한다.
        const layers: string[] = [];
        if (darkest) layers.push(darkest);
        else if (options.onImage) layers.push(style.backgroundColor);
        else {
          for (let node: Element | null = el; node; node = node.parentElement) {
            layers.unshift(getComputedStyle(node).backgroundColor);
          }
        }
        const bg = luminance(layers);
        const fg = luminance([...layers, ink]);
        return (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
      }));
    }, { onImage, map });

    expect(minimum).toBeGreaterThanOrEqual(4.5);
  });
}
