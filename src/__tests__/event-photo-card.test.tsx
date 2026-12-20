import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { existsSync } from "node:fs";
import { eventCardImages } from "@/lib/events/event-image";
import { EventPhotoCard } from "@/components/events/event-photo-card";
import type { FarmEvent } from "@/lib/data/events";

const event: FarmEvent = {
  id: "example", region: "전라남도", sigungu: "장성군",
  title: "용매골마을 농촌에서 살아보기 (귀촌형)", type: "살아보기",
  date: "2026-09-10", dateEnd: "2026-10-10", status: "마감",
  organization: "체험마을", location: "전라남도 장성군", cost: "",
  capacity: null, target: "", description: "", url: "",
};

describe("체험 행사 카드", () => {
  it("마을 사진이 없는 경우 지역 그림에 마을명과 시작일을 올린다", () => {
    const html = renderToStaticMarkup(<EventPhotoCard event={event} />);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const cover = doc.querySelector("[data-season]");
    expect(cover?.textContent).toContain("9월 10일 시작");
    expect(cover?.textContent).toContain("용매골마을");
    expect(cover?.textContent).toContain("일러스트");
    expect(doc.querySelector("a")?.getAttribute("href")).toBe("/events/example");
  });

  it("같은 날 같은 지역의 두 마을은 서로 다른 그림을 쓰고 실제 사진은 그대로 둔다", () => {
    const photo = { ...event, imageUrl: "https://www.greendaero.go.kr/svc/common/board/img/example.do" };
    const cards = eventCardImages([event, photo, { ...event, title: "태인마을 농촌에서 살아보기" }]);
    expect(cards[0].src).not.toBe(cards[2].src);
    expect(cards[1]).toMatchObject({ src: photo.imageUrl, kind: "photo" });
    for (const image of [cards[0], cards[2]]) {
      expect(image.kind).toBe("illustration");
      expect(existsSync("public" + image.src)).toBe(true);
    }
  });

  it("원본 사진은 일러스트나 문구로 덮지 않는다", () => {
    const imageUrl = "https://www.greendaero.go.kr/svc/common/board/img/example.do";
    const html = renderToStaticMarkup(<EventPhotoCard event={{ ...event, imageUrl }} />);
    expect(html).toContain("용매골마을 사진");
    expect(html).not.toContain("일러스트");
    expect(html).not.toContain("data-season");
  });
});
