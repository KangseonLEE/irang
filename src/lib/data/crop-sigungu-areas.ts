/**
 * 작물별 재배면적 상위 시·군·구 — 2025 농림어업총조사 (scripts/collect-crop-sigungu-areas.ts 가 생성, 손으로 고치지 않는다)
 *
 * 항목: crop-sigungu-tables.ts. 수집 때 항목 이름·단위·시·군·구 짝·원천 시·도 = 시·군·구 합을 확인했다.
 * 작물 상세 '주요 산지 (시·군·구)' 칩이 이 순서를 쓴다. 시·도 행(provinces)은 CROP_AREAS(농작물생산조사)가 없는 작물의
 * 주산지(majorRegions) 근거다 — 원천 시·도 행 값, 큰 순. 수집일: 2026-12-05
 * 상위 목록(top)은 주소지 쏠림 단위를 뺐다 — 실제 경지면적(DT_1EB002 2025) 대비 벼 > 1.6배면 벼, 37개 작물 합 > 1.3배면
 * 모든 작물(CROP_SIGUNGU_RESIDENCE_SKEW, scripts/lib/residence-skew.ts).
 */

export interface CropSigunguArea {
  /** 더한 원천 항목 (표 ID + 항목 이름) */
  items: string[];
  /** 원천 단위 */
  unit: string;
  /** 시·도 행 합 */
  totalArea: number;
  /** 시·도별 재배면적(원천 시·도 행), 큰 순 */
  provinces: { provinceId: string; area: number }[];
  /** 재배면적 큰 순 상위 시·군·구 */
  top: { sigunguId: string; area: number }[];
}

export const CROP_SIGUNGU_YEAR = 2025;

export const CROP_SIGUNGU_AREAS: Record<string, CropSigunguArea> = {
  "rice": {
    "items": [
      "DT_1AG25401 재배 면적"
    ],
    "unit": "ha",
    "totalArea": 532520.7,
    "provinces": [
      {
        "provinceId": "jeonnam",
        "area": 107444
      },
      {
        "provinceId": "chungnam",
        "area": 95471.5
      },
      {
        "provinceId": "jeonbuk",
        "area": 83300.2
      },
      {
        "provinceId": "gyeongbuk",
        "area": 68924.6
      },
      {
        "provinceId": "gyeonggi",
        "area": 56287.6
      },
      {
        "provinceId": "gyeongnam",
        "area": 49295.3
      },
      {
        "provinceId": "chungbuk",
        "area": 25964.5
      },
      {
        "provinceId": "gangwon",
        "area": 22769.3
      },
      {
        "provinceId": "incheon",
        "area": 9365
      },
      {
        "provinceId": "daegu",
        "area": 3745.3
      },
      {
        "provinceId": "sejong",
        "area": 3032
      },
      {
        "provinceId": "gwangju",
        "area": 2596.1
      },
      {
        "provinceId": "busan",
        "area": 2262
      },
      {
        "provinceId": "ulsan",
        "area": 2056.7
      },
      {
        "provinceId": "jeju",
        "area": 6.6
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "haenam",
        "area": 13837.6
      },
      {
        "sigunguId": "dangjin",
        "area": 13447.6
      },
      {
        "sigunguId": "iksan",
        "area": 12753.8
      },
      {
        "sigunguId": "seosan",
        "area": 11445.6
      },
      {
        "sigunguId": "gimje",
        "area": 10156
      },
      {
        "sigunguId": "gunsan",
        "area": 9629.5
      },
      {
        "sigunguId": "yeongam",
        "area": 9618.5
      },
      {
        "sigunguId": "jeongeup",
        "area": 9439.2
      },
      {
        "sigunguId": "buan",
        "area": 9112.1
      },
      {
        "sigunguId": "gochang",
        "area": 9100
      }
    ]
  },
  "corn": {
    "items": [
      "DT_1AG25402 옥수수_면적"
    ],
    "unit": "ha",
    "totalArea": 12756.1,
    "provinces": [
      {
        "provinceId": "gangwon",
        "area": 5328.3
      },
      {
        "provinceId": "chungbuk",
        "area": 2080.1
      },
      {
        "provinceId": "gyeonggi",
        "area": 1615.8
      },
      {
        "provinceId": "jeonnam",
        "area": 891.4
      },
      {
        "provinceId": "chungnam",
        "area": 665.6
      },
      {
        "provinceId": "gyeongbuk",
        "area": 663.6
      },
      {
        "provinceId": "jeonbuk",
        "area": 641.3
      },
      {
        "provinceId": "gyeongnam",
        "area": 466.2
      },
      {
        "provinceId": "sejong",
        "area": 83.5
      },
      {
        "provinceId": "incheon",
        "area": 79.4
      },
      {
        "provinceId": "ulsan",
        "area": 71.2
      },
      {
        "provinceId": "busan",
        "area": 68.1
      },
      {
        "provinceId": "jeju",
        "area": 66.6
      },
      {
        "provinceId": "daegu",
        "area": 24.9
      },
      {
        "provinceId": "gwangju",
        "area": 10.1
      },
      {
        "provinceId": "seoul",
        "area": 0
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "hongcheon",
        "area": 878.3
      },
      {
        "sigunguId": "goesan",
        "area": 718
      },
      {
        "sigunguId": "hoengseong",
        "area": 683.6
      },
      {
        "sigunguId": "wonju",
        "area": 603.9
      },
      {
        "sigunguId": "yeongwol",
        "area": 555.4
      },
      {
        "sigunguId": "jeongseon",
        "area": 383.8
      },
      {
        "sigunguId": "chuncheon",
        "area": 375.1
      },
      {
        "sigunguId": "pyeongchang",
        "area": 330
      },
      {
        "sigunguId": "cheongju",
        "area": 321.5
      },
      {
        "sigunguId": "chungju",
        "area": 298.8
      }
    ]
  },
  "soybean": {
    "items": [
      "DT_1AG25402 콩_면적"
    ],
    "unit": "ha",
    "totalArea": 48196.4,
    "provinces": [
      {
        "provinceId": "jeonbuk",
        "area": 11007.8
      },
      {
        "provinceId": "gyeongbuk",
        "area": 6465.2
      },
      {
        "provinceId": "chungnam",
        "area": 6239.4
      },
      {
        "provinceId": "chungbuk",
        "area": 5305.6
      },
      {
        "provinceId": "gyeonggi",
        "area": 5302.2
      },
      {
        "provinceId": "jeonnam",
        "area": 5029.6
      },
      {
        "provinceId": "gangwon",
        "area": 3583
      },
      {
        "provinceId": "jeju",
        "area": 2529.7
      },
      {
        "provinceId": "gyeongnam",
        "area": 1724.4
      },
      {
        "provinceId": "incheon",
        "area": 413.3
      },
      {
        "provinceId": "sejong",
        "area": 180.2
      },
      {
        "provinceId": "daegu",
        "area": 164.3
      },
      {
        "provinceId": "gwangju",
        "area": 142.1
      },
      {
        "provinceId": "busan",
        "area": 62.6
      },
      {
        "provinceId": "ulsan",
        "area": 46.9
      },
      {
        "provinceId": "seoul",
        "area": 0.1
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "gimje",
        "area": 4007.4
      },
      {
        "sigunguId": "buan",
        "area": 2102.1
      },
      {
        "sigunguId": "jeju-si",
        "area": 1944.7
      },
      {
        "sigunguId": "goesan",
        "area": 1304.6
      },
      {
        "sigunguId": "jeongeup",
        "area": 1133.9
      },
      {
        "sigunguId": "dangjin",
        "area": 1114.5
      },
      {
        "sigunguId": "chungju",
        "area": 1040.4
      },
      {
        "sigunguId": "andong",
        "area": 1029.5
      },
      {
        "sigunguId": "paju",
        "area": 1005.1
      },
      {
        "sigunguId": "yeoncheon",
        "area": 939.5
      }
    ]
  },
  "potato": {
    "items": [
      "DT_1AG25402 감자_면적"
    ],
    "unit": "ha",
    "totalArea": 13692.3,
    "provinces": [
      {
        "provinceId": "gangwon",
        "area": 4794.6
      },
      {
        "provinceId": "chungnam",
        "area": 1508.2
      },
      {
        "provinceId": "gyeonggi",
        "area": 1392.1
      },
      {
        "provinceId": "gyeongbuk",
        "area": 1216.8
      },
      {
        "provinceId": "jeonnam",
        "area": 1041.7
      },
      {
        "provinceId": "gyeongnam",
        "area": 958.8
      },
      {
        "provinceId": "jeonbuk",
        "area": 862.5
      },
      {
        "provinceId": "chungbuk",
        "area": 722
      },
      {
        "provinceId": "jeju",
        "area": 710.9
      },
      {
        "provinceId": "incheon",
        "area": 228.4
      },
      {
        "provinceId": "busan",
        "area": 82.2
      },
      {
        "provinceId": "sejong",
        "area": 63.7
      },
      {
        "provinceId": "ulsan",
        "area": 45.2
      },
      {
        "provinceId": "daegu",
        "area": 41.6
      },
      {
        "provinceId": "gwangju",
        "area": 23.6
      },
      {
        "provinceId": "seoul",
        "area": 0
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "pyeongchang",
        "area": 1249.4
      },
      {
        "sigunguId": "hongcheon",
        "area": 799.2
      },
      {
        "sigunguId": "gangneung",
        "area": 732.5
      },
      {
        "sigunguId": "boseong",
        "area": 607.7
      },
      {
        "sigunguId": "dangjin",
        "area": 509.1
      },
      {
        "sigunguId": "gimje",
        "area": 474
      },
      {
        "sigunguId": "miryang",
        "area": 430.3
      },
      {
        "sigunguId": "jeju-si",
        "area": 389.7
      },
      {
        "sigunguId": "seosan",
        "area": 388
      },
      {
        "sigunguId": "jeongseon",
        "area": 356.8
      }
    ]
  },
  "sweet-potato": {
    "items": [
      "DT_1AG25402 고구마_면적"
    ],
    "unit": "ha",
    "totalArea": 16662.6,
    "provinces": [
      {
        "provinceId": "jeonnam",
        "area": 3626.1
      },
      {
        "provinceId": "gyeonggi",
        "area": 3155.7
      },
      {
        "provinceId": "jeonbuk",
        "area": 2614.9
      },
      {
        "provinceId": "chungnam",
        "area": 2555.4
      },
      {
        "provinceId": "gyeongbuk",
        "area": 1081.9
      },
      {
        "provinceId": "chungbuk",
        "area": 990.4
      },
      {
        "provinceId": "gyeongnam",
        "area": 913.2
      },
      {
        "provinceId": "incheon",
        "area": 674.2
      },
      {
        "provinceId": "gangwon",
        "area": 655.9
      },
      {
        "provinceId": "busan",
        "area": 107.9
      },
      {
        "provinceId": "sejong",
        "area": 97.3
      },
      {
        "provinceId": "ulsan",
        "area": 55.2
      },
      {
        "provinceId": "gwangju",
        "area": 54.9
      },
      {
        "provinceId": "daegu",
        "area": 48.8
      },
      {
        "provinceId": "jeju",
        "area": 30.8
      },
      {
        "provinceId": "seoul",
        "area": 0
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "yeoju",
        "area": 1172.2
      },
      {
        "sigunguId": "haenam",
        "area": 1149.4
      },
      {
        "sigunguId": "iksan",
        "area": 897.4
      },
      {
        "sigunguId": "yeongam",
        "area": 848.9
      },
      {
        "sigunguId": "dangjin",
        "area": 728.2
      },
      {
        "sigunguId": "muan",
        "area": 696.1
      },
      {
        "sigunguId": "gimje",
        "area": 568.7
      },
      {
        "sigunguId": "icheon",
        "area": 444.7
      },
      {
        "sigunguId": "gochang",
        "area": 366.5
      },
      {
        "sigunguId": "ganghwa",
        "area": 363.9
      }
    ]
  },
  "napa-cabbage": {
    "items": [
      "DT_1AG25403 배추_면적",
      "DT_1AG25407 배추_면적"
    ],
    "unit": "ha",
    "totalArea": 21611.3,
    "provinces": [
      {
        "provinceId": "jeonnam",
        "area": 7166.2
      },
      {
        "provinceId": "gangwon",
        "area": 4399
      },
      {
        "provinceId": "gyeongbuk",
        "area": 2326.9
      },
      {
        "provinceId": "gyeonggi",
        "area": 1735.8
      },
      {
        "provinceId": "chungbuk",
        "area": 1451.7
      },
      {
        "provinceId": "chungnam",
        "area": 1396
      },
      {
        "provinceId": "jeonbuk",
        "area": 1327.6
      },
      {
        "provinceId": "gyeongnam",
        "area": 960.8
      },
      {
        "provinceId": "busan",
        "area": 227.2
      },
      {
        "provinceId": "incheon",
        "area": 146.8
      },
      {
        "provinceId": "daegu",
        "area": 130.4
      },
      {
        "provinceId": "jeju",
        "area": 120.6
      },
      {
        "provinceId": "ulsan",
        "area": 91.1
      },
      {
        "provinceId": "gwangju",
        "area": 77.6
      },
      {
        "provinceId": "sejong",
        "area": 53.4
      },
      {
        "provinceId": "seoul",
        "area": 0.2
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "haenam",
        "area": 4444.6
      },
      {
        "sigunguId": "pyeongchang",
        "area": 1154.2
      },
      {
        "sigunguId": "jindo",
        "area": 1054.9
      },
      {
        "sigunguId": "gangneung",
        "area": 555.4
      },
      {
        "sigunguId": "goesan",
        "area": 541.6
      },
      {
        "sigunguId": "yeongyang",
        "area": 485.2
      },
      {
        "sigunguId": "jeongseon",
        "area": 455.8
      },
      {
        "sigunguId": "taebaek",
        "area": 435.2
      },
      {
        "sigunguId": "muan",
        "area": 367.1
      },
      {
        "sigunguId": "mungyeong",
        "area": 354.6
      }
    ]
  },
  "radish": {
    "items": [
      "DT_1AG25403 무_면적",
      "DT_1AG25407 무_면적"
    ],
    "unit": "ha",
    "totalArea": 10804.6,
    "provinces": [
      {
        "provinceId": "jeju",
        "area": 3799.4
      },
      {
        "provinceId": "gangwon",
        "area": 2113
      },
      {
        "provinceId": "gyeonggi",
        "area": 971
      },
      {
        "provinceId": "jeonnam",
        "area": 811.1
      },
      {
        "provinceId": "jeonbuk",
        "area": 782
      },
      {
        "provinceId": "chungnam",
        "area": 773.3
      },
      {
        "provinceId": "gyeongbuk",
        "area": 492.6
      },
      {
        "provinceId": "gyeongnam",
        "area": 396.2
      },
      {
        "provinceId": "chungbuk",
        "area": 269.3
      },
      {
        "provinceId": "busan",
        "area": 111.7
      },
      {
        "provinceId": "incheon",
        "area": 85.7
      },
      {
        "provinceId": "gwangju",
        "area": 83
      },
      {
        "provinceId": "ulsan",
        "area": 46.1
      },
      {
        "provinceId": "daegu",
        "area": 41.6
      },
      {
        "provinceId": "sejong",
        "area": 28.2
      },
      {
        "provinceId": "seoul",
        "area": 0.3
      },
      {
        "provinceId": "daejeon",
        "area": 0.1
      }
    ],
    "top": [
      {
        "sigunguId": "seogwipo",
        "area": 2480.2
      },
      {
        "sigunguId": "jeju-si",
        "area": 1319.2
      },
      {
        "sigunguId": "pyeongchang",
        "area": 660.3
      },
      {
        "sigunguId": "hongcheon",
        "area": 457.1
      },
      {
        "sigunguId": "gochang",
        "area": 429.7
      },
      {
        "sigunguId": "gangneung",
        "area": 268.1
      },
      {
        "sigunguId": "jeongseon",
        "area": 265.8
      },
      {
        "sigunguId": "yeongam",
        "area": 240.5
      },
      {
        "sigunguId": "dangjin",
        "area": 230
      },
      {
        "sigunguId": "hwaseong",
        "area": 172.7
      }
    ]
  },
  "chili-pepper": {
    "items": [
      "DT_1AG25403 고추_면적",
      "DT_1AG25407 고추_면적"
    ],
    "unit": "ha",
    "totalArea": 32007,
    "provinces": [
      {
        "provinceId": "gyeongbuk",
        "area": 7060.2
      },
      {
        "provinceId": "gangwon",
        "area": 3854.4
      },
      {
        "provinceId": "jeonnam",
        "area": 3746.2
      },
      {
        "provinceId": "chungnam",
        "area": 3570.8
      },
      {
        "provinceId": "jeonbuk",
        "area": 3564.8
      },
      {
        "provinceId": "gyeongnam",
        "area": 3155.3
      },
      {
        "provinceId": "gyeonggi",
        "area": 3059.4
      },
      {
        "provinceId": "chungbuk",
        "area": 2685.1
      },
      {
        "provinceId": "incheon",
        "area": 498.8
      },
      {
        "provinceId": "busan",
        "area": 210.3
      },
      {
        "provinceId": "daegu",
        "area": 188.1
      },
      {
        "provinceId": "sejong",
        "area": 126
      },
      {
        "provinceId": "gwangju",
        "area": 116.9
      },
      {
        "provinceId": "ulsan",
        "area": 109.5
      },
      {
        "provinceId": "jeju",
        "area": 61.2
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "andong",
        "area": 1284.3
      },
      {
        "sigunguId": "yeongyang",
        "area": 1261.7
      },
      {
        "sigunguId": "bonghwa",
        "area": 1126.1
      },
      {
        "sigunguId": "gochang",
        "area": 724.1
      },
      {
        "sigunguId": "jinju",
        "area": 662.7
      },
      {
        "sigunguId": "hongcheon",
        "area": 551.1
      },
      {
        "sigunguId": "yeongju",
        "area": 527.9
      },
      {
        "sigunguId": "cheongyang",
        "area": 524.6
      },
      {
        "sigunguId": "jeongeup",
        "area": 521.6
      },
      {
        "sigunguId": "miryang",
        "area": 519.1
      }
    ]
  },
  "onion": {
    "items": [
      "DT_1AG25403 양파_면적"
    ],
    "unit": "ha",
    "totalArea": 10201.9,
    "provinces": [
      {
        "provinceId": "jeonnam",
        "area": 4222.3
      },
      {
        "provinceId": "gyeongnam",
        "area": 1642.3
      },
      {
        "provinceId": "gyeongbuk",
        "area": 1198.5
      },
      {
        "provinceId": "jeonbuk",
        "area": 995.4
      },
      {
        "provinceId": "chungnam",
        "area": 805.9
      },
      {
        "provinceId": "jeju",
        "area": 577.4
      },
      {
        "provinceId": "gyeonggi",
        "area": 270.1
      },
      {
        "provinceId": "daegu",
        "area": 143.5
      },
      {
        "provinceId": "chungbuk",
        "area": 104.6
      },
      {
        "provinceId": "gangwon",
        "area": 85.5
      },
      {
        "provinceId": "busan",
        "area": 56.9
      },
      {
        "provinceId": "gwangju",
        "area": 29.1
      },
      {
        "provinceId": "incheon",
        "area": 27.1
      },
      {
        "provinceId": "ulsan",
        "area": 25.3
      },
      {
        "provinceId": "sejong",
        "area": 18
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "muan",
        "area": 2137.6
      },
      {
        "sigunguId": "sinan",
        "area": 646.5
      },
      {
        "sigunguId": "goheung",
        "area": 442
      },
      {
        "sigunguId": "hamyang",
        "area": 382.2
      },
      {
        "sigunguId": "seosan",
        "area": 369.3
      },
      {
        "sigunguId": "changnyeong",
        "area": 362.8
      },
      {
        "sigunguId": "goryeong",
        "area": 336.9
      },
      {
        "sigunguId": "hampyeong",
        "area": 322.8
      },
      {
        "sigunguId": "jeju-si",
        "area": 306.9
      },
      {
        "sigunguId": "seogwipo",
        "area": 270.5
      }
    ]
  },
  "green-onion": {
    "items": [
      "DT_1AG25403 대파_면적"
    ],
    "unit": "ha",
    "totalArea": 7528.2,
    "provinces": [
      {
        "provinceId": "jeonnam",
        "area": 2931.2
      },
      {
        "provinceId": "gangwon",
        "area": 1263.1
      },
      {
        "provinceId": "gyeonggi",
        "area": 782.1
      },
      {
        "provinceId": "jeonbuk",
        "area": 613.8
      },
      {
        "provinceId": "chungbuk",
        "area": 454
      },
      {
        "provinceId": "gyeongbuk",
        "area": 425.4
      },
      {
        "provinceId": "chungnam",
        "area": 297.6
      },
      {
        "provinceId": "busan",
        "area": 258
      },
      {
        "provinceId": "gyeongnam",
        "area": 231.2
      },
      {
        "provinceId": "jeju",
        "area": 173.5
      },
      {
        "provinceId": "incheon",
        "area": 34.9
      },
      {
        "provinceId": "sejong",
        "area": 20.2
      },
      {
        "provinceId": "ulsan",
        "area": 17.3
      },
      {
        "provinceId": "gwangju",
        "area": 13.3
      },
      {
        "provinceId": "daegu",
        "area": 12.3
      },
      {
        "provinceId": "seoul",
        "area": 0.3
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "sinan",
        "area": 1308.4
      },
      {
        "sigunguId": "jindo",
        "area": 1052.4
      },
      {
        "sigunguId": "pyeongchang",
        "area": 651.4
      },
      {
        "sigunguId": "yeonggwang",
        "area": 288
      },
      {
        "sigunguId": "wanju",
        "area": 272.5
      },
      {
        "sigunguId": "gangseo-busan",
        "area": 180.6
      },
      {
        "sigunguId": "cheorwon",
        "area": 174.2
      },
      {
        "sigunguId": "cheongju",
        "area": 170.6
      },
      {
        "sigunguId": "jeju-si",
        "area": 162.7
      },
      {
        "sigunguId": "icheon",
        "area": 162.3
      }
    ]
  },
  "garlic": {
    "items": [
      "DT_1AG25403 마늘_면적"
    ],
    "unit": "ha",
    "totalArea": 17692.8,
    "provinces": [
      {
        "provinceId": "gyeongnam",
        "area": 5296.6
      },
      {
        "provinceId": "chungnam",
        "area": 3311.5
      },
      {
        "provinceId": "gyeongbuk",
        "area": 2934.6
      },
      {
        "provinceId": "jeonnam",
        "area": 2471.5
      },
      {
        "provinceId": "jeju",
        "area": 936.8
      },
      {
        "provinceId": "jeonbuk",
        "area": 705.4
      },
      {
        "provinceId": "gyeonggi",
        "area": 600
      },
      {
        "provinceId": "chungbuk",
        "area": 515.9
      },
      {
        "provinceId": "daegu",
        "area": 480.4
      },
      {
        "provinceId": "gangwon",
        "area": 170.1
      },
      {
        "provinceId": "busan",
        "area": 94.2
      },
      {
        "provinceId": "incheon",
        "area": 73.1
      },
      {
        "provinceId": "ulsan",
        "area": 41.1
      },
      {
        "provinceId": "sejong",
        "area": 34.2
      },
      {
        "provinceId": "gwangju",
        "area": 27.4
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "changnyeong",
        "area": 3068.1
      },
      {
        "sigunguId": "seosan",
        "area": 1270.3
      },
      {
        "sigunguId": "yeongcheon",
        "area": 981.3
      },
      {
        "sigunguId": "taean",
        "area": 945
      },
      {
        "sigunguId": "hapcheon",
        "area": 934
      },
      {
        "sigunguId": "uiseong",
        "area": 677.4
      },
      {
        "sigunguId": "goryeong",
        "area": 615.4
      },
      {
        "sigunguId": "goheung",
        "area": 606.9
      },
      {
        "sigunguId": "seogwipo",
        "area": 545.3
      },
      {
        "sigunguId": "sinan",
        "area": 431.4
      }
    ]
  },
  "spinach": {
    "items": [
      "DT_1AG25403 시금치_면적",
      "DT_1AG25407 시금치_면적"
    ],
    "unit": "ha",
    "totalArea": 4039.5,
    "provinces": [
      {
        "provinceId": "gyeongnam",
        "area": 1528.2
      },
      {
        "provinceId": "gyeonggi",
        "area": 1024.4
      },
      {
        "provinceId": "jeonnam",
        "area": 780
      },
      {
        "provinceId": "gyeongbuk",
        "area": 310.8
      },
      {
        "provinceId": "chungnam",
        "area": 126.4
      },
      {
        "provinceId": "chungbuk",
        "area": 67.9
      },
      {
        "provinceId": "busan",
        "area": 54.7
      },
      {
        "provinceId": "jeonbuk",
        "area": 43.4
      },
      {
        "provinceId": "gangwon",
        "area": 31.1
      },
      {
        "provinceId": "incheon",
        "area": 22
      },
      {
        "provinceId": "jeju",
        "area": 19.7
      },
      {
        "provinceId": "daegu",
        "area": 12.1
      },
      {
        "provinceId": "sejong",
        "area": 8
      },
      {
        "provinceId": "ulsan",
        "area": 6.8
      },
      {
        "provinceId": "gwangju",
        "area": 3.8
      },
      {
        "provinceId": "seoul",
        "area": 0.2
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "namhae",
        "area": 1060.8
      },
      {
        "sigunguId": "pocheon",
        "area": 544.4
      },
      {
        "sigunguId": "sinan",
        "area": 412.1
      },
      {
        "sigunguId": "goseong-gn",
        "area": 258.7
      },
      {
        "sigunguId": "muan",
        "area": 172.7
      },
      {
        "sigunguId": "pohang",
        "area": 154.8
      },
      {
        "sigunguId": "goyang",
        "area": 141.5
      },
      {
        "sigunguId": "yeongdeok",
        "area": 102.6
      },
      {
        "sigunguId": "namyangju",
        "area": 96.9
      },
      {
        "sigunguId": "icheon",
        "area": 91.4
      }
    ]
  },
  "lettuce": {
    "items": [
      "DT_1AG25403 상추_면적",
      "DT_1AG25407 상추_면적"
    ],
    "unit": "ha",
    "totalArea": 2885.7,
    "provinces": [
      {
        "provinceId": "gyeonggi",
        "area": 584.6
      },
      {
        "provinceId": "chungnam",
        "area": 577.5
      },
      {
        "provinceId": "jeonbuk",
        "area": 558.9
      },
      {
        "provinceId": "gangwon",
        "area": 268
      },
      {
        "provinceId": "chungbuk",
        "area": 231.9
      },
      {
        "provinceId": "gyeongbuk",
        "area": 207.9
      },
      {
        "provinceId": "gyeongnam",
        "area": 170.7
      },
      {
        "provinceId": "jeonnam",
        "area": 102
      },
      {
        "provinceId": "busan",
        "area": 87
      },
      {
        "provinceId": "jeju",
        "area": 32.2
      },
      {
        "provinceId": "incheon",
        "area": 24.5
      },
      {
        "provinceId": "daegu",
        "area": 14.9
      },
      {
        "provinceId": "sejong",
        "area": 9.9
      },
      {
        "provinceId": "ulsan",
        "area": 8.9
      },
      {
        "provinceId": "gwangju",
        "area": 6.7
      },
      {
        "provinceId": "seoul",
        "area": 0.1
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "nonsan",
        "area": 413.3
      },
      {
        "sigunguId": "icheon",
        "area": 220
      },
      {
        "sigunguId": "namwon",
        "area": 167.5
      },
      {
        "sigunguId": "iksan",
        "area": 163.5
      },
      {
        "sigunguId": "chungju",
        "area": 151.9
      },
      {
        "sigunguId": "wanju",
        "area": 85
      },
      {
        "sigunguId": "hoengseong",
        "area": 84
      },
      {
        "sigunguId": "yeongyang",
        "area": 74
      },
      {
        "sigunguId": "pyeongchang",
        "area": 62.8
      },
      {
        "sigunguId": "yangpyeong",
        "area": 47.6
      }
    ]
  },
  "zucchini": {
    "items": [
      "DT_1AG25403 호박_면적",
      "DT_1AG25407 호박_면적"
    ],
    "unit": "ha",
    "totalArea": 4284.8,
    "provinces": [
      {
        "provinceId": "gangwon",
        "area": 790.8
      },
      {
        "provinceId": "gyeongnam",
        "area": 763.5
      },
      {
        "provinceId": "jeonnam",
        "area": 580.4
      },
      {
        "provinceId": "gyeongbuk",
        "area": 480.1
      },
      {
        "provinceId": "gyeonggi",
        "area": 457
      },
      {
        "provinceId": "chungbuk",
        "area": 372.7
      },
      {
        "provinceId": "chungnam",
        "area": 240
      },
      {
        "provinceId": "jeju",
        "area": 236.1
      },
      {
        "provinceId": "jeonbuk",
        "area": 227.5
      },
      {
        "provinceId": "busan",
        "area": 36.5
      },
      {
        "provinceId": "incheon",
        "area": 34.4
      },
      {
        "provinceId": "sejong",
        "area": 23.7
      },
      {
        "provinceId": "gwangju",
        "area": 21.7
      },
      {
        "provinceId": "daegu",
        "area": 11.5
      },
      {
        "provinceId": "ulsan",
        "area": 8.6
      },
      {
        "provinceId": "seoul",
        "area": 0.2
      },
      {
        "provinceId": "daejeon",
        "area": 0.1
      }
    ],
    "top": [
      {
        "sigunguId": "jinju",
        "area": 359.2
      },
      {
        "sigunguId": "hongcheon",
        "area": 355.8
      },
      {
        "sigunguId": "jeju-si",
        "area": 202
      },
      {
        "sigunguId": "cheongju",
        "area": 187.2
      },
      {
        "sigunguId": "andong",
        "area": 143.2
      },
      {
        "sigunguId": "namhae",
        "area": 137.7
      },
      {
        "sigunguId": "hampyeong",
        "area": 136.1
      },
      {
        "sigunguId": "hwacheon",
        "area": 133.5
      },
      {
        "sigunguId": "haenam",
        "area": 98.8
      },
      {
        "sigunguId": "gochang",
        "area": 87
      }
    ]
  },
  "cucumber": {
    "items": [
      "DT_1AG25403 오이_면적",
      "DT_1AG25407 오이_면적"
    ],
    "unit": "ha",
    "totalArea": 3053.6,
    "provinces": [
      {
        "provinceId": "gangwon",
        "area": 764.8
      },
      {
        "provinceId": "chungnam",
        "area": 521.5
      },
      {
        "provinceId": "gyeonggi",
        "area": 449
      },
      {
        "provinceId": "gyeongbuk",
        "area": 353.2
      },
      {
        "provinceId": "chungbuk",
        "area": 326.4
      },
      {
        "provinceId": "jeonnam",
        "area": 175.9
      },
      {
        "provinceId": "jeonbuk",
        "area": 140.3
      },
      {
        "provinceId": "gyeongnam",
        "area": 130.2
      },
      {
        "provinceId": "daegu",
        "area": 57.7
      },
      {
        "provinceId": "sejong",
        "area": 36.9
      },
      {
        "provinceId": "jeju",
        "area": 32.3
      },
      {
        "provinceId": "incheon",
        "area": 31.8
      },
      {
        "provinceId": "gwangju",
        "area": 15.6
      },
      {
        "provinceId": "busan",
        "area": 14.1
      },
      {
        "provinceId": "ulsan",
        "area": 3.8
      },
      {
        "provinceId": "daejeon",
        "area": 0.1
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "hongcheon",
        "area": 321.1
      },
      {
        "sigunguId": "cheonan",
        "area": 258.4
      },
      {
        "sigunguId": "sangju",
        "area": 205.2
      },
      {
        "sigunguId": "chuncheon",
        "area": 148.4
      },
      {
        "sigunguId": "yanggu",
        "area": 130.5
      },
      {
        "sigunguId": "jincheon",
        "area": 110.7
      },
      {
        "sigunguId": "gongju",
        "area": 105.7
      },
      {
        "sigunguId": "jecheon",
        "area": 78.9
      },
      {
        "sigunguId": "suncheon",
        "area": 76
      },
      {
        "sigunguId": "changnyeong",
        "area": 72.9
      }
    ]
  },
  "eggplant": {
    "items": [
      "DT_1AG25403 가지_면적"
    ],
    "unit": "ha",
    "totalArea": 459.3,
    "provinces": [
      {
        "provinceId": "gyeonggi",
        "area": 134
      },
      {
        "provinceId": "gangwon",
        "area": 107
      },
      {
        "provinceId": "gyeongnam",
        "area": 58.6
      },
      {
        "provinceId": "gyeongbuk",
        "area": 52.9
      },
      {
        "provinceId": "chungnam",
        "area": 24.5
      },
      {
        "provinceId": "chungbuk",
        "area": 17
      },
      {
        "provinceId": "jeonbuk",
        "area": 16.8
      },
      {
        "provinceId": "jeonnam",
        "area": 11.7
      },
      {
        "provinceId": "busan",
        "area": 10.7
      },
      {
        "provinceId": "daegu",
        "area": 8.5
      },
      {
        "provinceId": "incheon",
        "area": 5.9
      },
      {
        "provinceId": "gwangju",
        "area": 4
      },
      {
        "provinceId": "jeju",
        "area": 3.3
      },
      {
        "provinceId": "ulsan",
        "area": 2.2
      },
      {
        "provinceId": "sejong",
        "area": 2.2
      },
      {
        "provinceId": "seoul",
        "area": 0
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "hongcheon",
        "area": 69.9
      },
      {
        "sigunguId": "yeoju",
        "area": 61
      },
      {
        "sigunguId": "chuncheon",
        "area": 26.2
      },
      {
        "sigunguId": "uiseong",
        "area": 20.7
      },
      {
        "sigunguId": "miryang",
        "area": 15.1
      },
      {
        "sigunguId": "gwangju-gg",
        "area": 12.6
      },
      {
        "sigunguId": "changnyeong",
        "area": 11.8
      }
    ]
  },
  "watermelon": {
    "items": [
      "DT_1AG25403 수박_면적",
      "DT_1AG25407 수박_면적"
    ],
    "unit": "ha",
    "totalArea": 7041.4,
    "provinces": [
      {
        "provinceId": "chungnam",
        "area": 1660.8
      },
      {
        "provinceId": "chungbuk",
        "area": 1464.3
      },
      {
        "provinceId": "jeonbuk",
        "area": 1460.2
      },
      {
        "provinceId": "gyeongbuk",
        "area": 887.7
      },
      {
        "provinceId": "gyeongnam",
        "area": 670.9
      },
      {
        "provinceId": "gangwon",
        "area": 235.1
      },
      {
        "provinceId": "jeonnam",
        "area": 171
      },
      {
        "provinceId": "daegu",
        "area": 166.6
      },
      {
        "provinceId": "gyeonggi",
        "area": 149.5
      },
      {
        "provinceId": "jeju",
        "area": 125
      },
      {
        "provinceId": "sejong",
        "area": 29.8
      },
      {
        "provinceId": "incheon",
        "area": 8.7
      },
      {
        "provinceId": "gwangju",
        "area": 6.1
      },
      {
        "provinceId": "busan",
        "area": 4
      },
      {
        "provinceId": "ulsan",
        "area": 1.7
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "buyeo",
        "area": 919.9
      },
      {
        "sigunguId": "gochang",
        "area": 820.3
      },
      {
        "sigunguId": "eumseong",
        "area": 773.8
      },
      {
        "sigunguId": "bonghwa",
        "area": 392.3
      },
      {
        "sigunguId": "nonsan",
        "area": 382.2
      },
      {
        "sigunguId": "haman",
        "area": 310.8
      },
      {
        "sigunguId": "jincheon",
        "area": 307.7
      },
      {
        "sigunguId": "jinan",
        "area": 206.5
      },
      {
        "sigunguId": "yanggu",
        "area": 204.7
      },
      {
        "sigunguId": "dalseong",
        "area": 166.7
      }
    ]
  },
  "carrot": {
    "items": [
      "DT_1AG25403 당근_면적"
    ],
    "unit": "ha",
    "totalArea": 2225.7,
    "provinces": [
      {
        "provinceId": "jeju",
        "area": 1538
      },
      {
        "provinceId": "gangwon",
        "area": 303.6
      },
      {
        "provinceId": "gyeongnam",
        "area": 174.1
      },
      {
        "provinceId": "busan",
        "area": 50.1
      },
      {
        "provinceId": "gyeonggi",
        "area": 46.2
      },
      {
        "provinceId": "gyeongbuk",
        "area": 42.8
      },
      {
        "provinceId": "jeonnam",
        "area": 28.7
      },
      {
        "provinceId": "chungbuk",
        "area": 12.9
      },
      {
        "provinceId": "jeonbuk",
        "area": 11.8
      },
      {
        "provinceId": "chungnam",
        "area": 10.3
      },
      {
        "provinceId": "incheon",
        "area": 2.3
      },
      {
        "provinceId": "sejong",
        "area": 2
      },
      {
        "provinceId": "ulsan",
        "area": 1.9
      },
      {
        "provinceId": "daegu",
        "area": 0.5
      },
      {
        "provinceId": "gwangju",
        "area": 0.5
      },
      {
        "provinceId": "seoul",
        "area": 0
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "jeju-si",
        "area": 1354.9
      },
      {
        "sigunguId": "seogwipo",
        "area": 183.1
      },
      {
        "sigunguId": "pyeongchang",
        "area": 149.2
      },
      {
        "sigunguId": "hongcheon",
        "area": 108.1
      }
    ]
  },
  "ginseng": {
    "items": [
      "DT_1AG25403 인삼_면적"
    ],
    "unit": "ha",
    "totalArea": 5979,
    "provinces": [
      {
        "provinceId": "gangwon",
        "area": 1266.1
      },
      {
        "provinceId": "chungnam",
        "area": 1124.9
      },
      {
        "provinceId": "chungbuk",
        "area": 1026.3
      },
      {
        "provinceId": "gyeonggi",
        "area": 996.9
      },
      {
        "provinceId": "jeonbuk",
        "area": 804.3
      },
      {
        "provinceId": "gyeongbuk",
        "area": 485.1
      },
      {
        "provinceId": "jeonnam",
        "area": 123.3
      },
      {
        "provinceId": "sejong",
        "area": 82.6
      },
      {
        "provinceId": "incheon",
        "area": 40.6
      },
      {
        "provinceId": "gyeongnam",
        "area": 26.3
      },
      {
        "provinceId": "busan",
        "area": 1.1
      },
      {
        "provinceId": "gwangju",
        "area": 0.5
      },
      {
        "provinceId": "jeju",
        "area": 0.4
      },
      {
        "provinceId": "daegu",
        "area": 0.3
      },
      {
        "provinceId": "ulsan",
        "area": 0.2
      },
      {
        "provinceId": "seoul",
        "area": 0.1
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "geumsan",
        "area": 613.9
      },
      {
        "sigunguId": "hongcheon",
        "area": 450.5
      },
      {
        "sigunguId": "yeongju",
        "area": 357.8
      },
      {
        "sigunguId": "gochang",
        "area": 330.7
      },
      {
        "sigunguId": "icheon",
        "area": 292.7
      },
      {
        "sigunguId": "goesan",
        "area": 241.1
      },
      {
        "sigunguId": "cheongju",
        "area": 187
      },
      {
        "sigunguId": "eumseong",
        "area": 185.6
      },
      {
        "sigunguId": "hoengseong",
        "area": 157.4
      },
      {
        "sigunguId": "yeoju",
        "area": 149.5
      }
    ]
  },
  "sesame": {
    "items": [
      "DT_1AG25403 참깨_면적"
    ],
    "unit": "ha",
    "totalArea": 7375.7,
    "provinces": [
      {
        "provinceId": "gyeongbuk",
        "area": 1880.4
      },
      {
        "provinceId": "jeonnam",
        "area": 1335.8
      },
      {
        "provinceId": "chungbuk",
        "area": 850.5
      },
      {
        "provinceId": "jeonbuk",
        "area": 839.3
      },
      {
        "provinceId": "chungnam",
        "area": 729.2
      },
      {
        "provinceId": "gyeongnam",
        "area": 586.9
      },
      {
        "provinceId": "gyeonggi",
        "area": 569.7
      },
      {
        "provinceId": "gangwon",
        "area": 257.4
      },
      {
        "provinceId": "daegu",
        "area": 127
      },
      {
        "provinceId": "jeju",
        "area": 54.5
      },
      {
        "provinceId": "sejong",
        "area": 44.8
      },
      {
        "provinceId": "gwangju",
        "area": 33.6
      },
      {
        "provinceId": "incheon",
        "area": 31.6
      },
      {
        "provinceId": "busan",
        "area": 20.7
      },
      {
        "provinceId": "ulsan",
        "area": 14.3
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "andong",
        "area": 406.4
      },
      {
        "sigunguId": "yecheon",
        "area": 374.7
      },
      {
        "sigunguId": "sinan",
        "area": 209.1
      },
      {
        "sigunguId": "uiseong",
        "area": 191
      },
      {
        "sigunguId": "chungju",
        "area": 177
      },
      {
        "sigunguId": "jeongeup",
        "area": 174.8
      },
      {
        "sigunguId": "cheongju",
        "area": 146.1
      },
      {
        "sigunguId": "yeongju",
        "area": 142.6
      },
      {
        "sigunguId": "muan",
        "area": 129.5
      },
      {
        "sigunguId": "gumi",
        "area": 129.2
      }
    ]
  },
  "perilla-seed": {
    "items": [
      "DT_1AG25403 들깨_면적"
    ],
    "unit": "ha",
    "totalArea": 21842.9,
    "provinces": [
      {
        "provinceId": "gyeonggi",
        "area": 4282.1
      },
      {
        "provinceId": "chungnam",
        "area": 3888.2
      },
      {
        "provinceId": "gangwon",
        "area": 3882.1
      },
      {
        "provinceId": "chungbuk",
        "area": 3098.2
      },
      {
        "provinceId": "gyeongbuk",
        "area": 2144.2
      },
      {
        "provinceId": "jeonbuk",
        "area": 1582.2
      },
      {
        "provinceId": "gyeongnam",
        "area": 1373
      },
      {
        "provinceId": "jeonnam",
        "area": 938.4
      },
      {
        "provinceId": "incheon",
        "area": 217.1
      },
      {
        "provinceId": "sejong",
        "area": 216.7
      },
      {
        "provinceId": "daegu",
        "area": 111.1
      },
      {
        "provinceId": "busan",
        "area": 43.2
      },
      {
        "provinceId": "ulsan",
        "area": 29.4
      },
      {
        "provinceId": "gwangju",
        "area": 25.3
      },
      {
        "provinceId": "jeju",
        "area": 11.7
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "cheongju",
        "area": 614.1
      },
      {
        "sigunguId": "hongcheon",
        "area": 501.7
      },
      {
        "sigunguId": "pocheon",
        "area": 496.8
      },
      {
        "sigunguId": "wonju",
        "area": 481
      },
      {
        "sigunguId": "jecheon",
        "area": 469.3
      },
      {
        "sigunguId": "geumsan",
        "area": 431.2
      },
      {
        "sigunguId": "hongseong",
        "area": 424.8
      },
      {
        "sigunguId": "chuncheon",
        "area": 422.3
      },
      {
        "sigunguId": "chungju",
        "area": 417
      },
      {
        "sigunguId": "paju",
        "area": 395.2
      }
    ]
  },
  "melon": {
    "items": [
      "DT_1AG25407 참외_면적"
    ],
    "unit": "ha",
    "totalArea": 2835.7,
    "provinces": [
      {
        "provinceId": "gyeongbuk",
        "area": 2622.7
      },
      {
        "provinceId": "daegu",
        "area": 159.1
      },
      {
        "provinceId": "gyeonggi",
        "area": 23.5
      },
      {
        "provinceId": "gyeongnam",
        "area": 21.7
      },
      {
        "provinceId": "jeonbuk",
        "area": 1.9
      },
      {
        "provinceId": "jeonnam",
        "area": 1.6
      },
      {
        "provinceId": "gangwon",
        "area": 1.3
      },
      {
        "provinceId": "chungnam",
        "area": 1.2
      },
      {
        "provinceId": "chungbuk",
        "area": 0.9
      },
      {
        "provinceId": "incheon",
        "area": 0.8
      },
      {
        "provinceId": "sejong",
        "area": 0.4
      },
      {
        "provinceId": "busan",
        "area": 0.2
      },
      {
        "provinceId": "seoul",
        "area": 0.1
      },
      {
        "provinceId": "daejeon",
        "area": 0.1
      },
      {
        "provinceId": "gwangju",
        "area": 0.1
      },
      {
        "provinceId": "jeju",
        "area": 0.1
      },
      {
        "provinceId": "ulsan",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "seongju",
        "area": 2196.4
      },
      {
        "sigunguId": "chilgok",
        "area": 213.9
      },
      {
        "sigunguId": "dalseong",
        "area": 159
      }
    ]
  },
  "tomato": {
    "items": [
      "DT_1AG25407 토마토(일반)_면적"
    ],
    "unit": "ha",
    "totalArea": 1477,
    "provinces": [
      {
        "provinceId": "gangwon",
        "area": 403.8
      },
      {
        "provinceId": "busan",
        "area": 258.8
      },
      {
        "provinceId": "gyeongnam",
        "area": 185.4
      },
      {
        "provinceId": "gyeongbuk",
        "area": 148.7
      },
      {
        "provinceId": "jeonnam",
        "area": 104
      },
      {
        "provinceId": "jeonbuk",
        "area": 101.6
      },
      {
        "provinceId": "gyeonggi",
        "area": 86.2
      },
      {
        "provinceId": "chungnam",
        "area": 80.8
      },
      {
        "provinceId": "chungbuk",
        "area": 37.6
      },
      {
        "provinceId": "daegu",
        "area": 26.8
      },
      {
        "provinceId": "incheon",
        "area": 14.5
      },
      {
        "provinceId": "gwangju",
        "area": 11.8
      },
      {
        "provinceId": "sejong",
        "area": 8.4
      },
      {
        "provinceId": "jeju",
        "area": 4.2
      },
      {
        "provinceId": "ulsan",
        "area": 4
      },
      {
        "provinceId": "seoul",
        "area": 0.3
      },
      {
        "provinceId": "daejeon",
        "area": 0.1
      }
    ],
    "top": [
      {
        "sigunguId": "gangseo-busan",
        "area": 228.1
      },
      {
        "sigunguId": "cheorwon",
        "area": 94.5
      },
      {
        "sigunguId": "hoengseong",
        "area": 88.6
      },
      {
        "sigunguId": "chuncheon",
        "area": 73.1
      },
      {
        "sigunguId": "gyeongju",
        "area": 52.5
      },
      {
        "sigunguId": "gimhae",
        "area": 51.9
      },
      {
        "sigunguId": "gwangju-gg",
        "area": 37.2
      },
      {
        "sigunguId": "jangsu",
        "area": 35.1
      },
      {
        "sigunguId": "yeongwol",
        "area": 35
      },
      {
        "sigunguId": "inje",
        "area": 34.2
      }
    ]
  },
  "cherry-tomato": {
    "items": [
      "DT_1AG25407 토마토(방울)_면적"
    ],
    "unit": "ha",
    "totalArea": 1499,
    "provinces": [
      {
        "provinceId": "chungnam",
        "area": 391.9
      },
      {
        "provinceId": "gangwon",
        "area": 344.1
      },
      {
        "provinceId": "jeonnam",
        "area": 204.7
      },
      {
        "provinceId": "chungbuk",
        "area": 145
      },
      {
        "provinceId": "jeonbuk",
        "area": 133.5
      },
      {
        "provinceId": "gyeongnam",
        "area": 99
      },
      {
        "provinceId": "gyeonggi",
        "area": 68.9
      },
      {
        "provinceId": "gyeongbuk",
        "area": 45.3
      },
      {
        "provinceId": "gwangju",
        "area": 27.6
      },
      {
        "provinceId": "incheon",
        "area": 11.8
      },
      {
        "provinceId": "jeju",
        "area": 11.3
      },
      {
        "provinceId": "busan",
        "area": 8.1
      },
      {
        "provinceId": "sejong",
        "area": 3.7
      },
      {
        "provinceId": "daegu",
        "area": 3.6
      },
      {
        "provinceId": "ulsan",
        "area": 0.5
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "nonsan",
        "area": 164.5
      },
      {
        "sigunguId": "hoengseong",
        "area": 155
      },
      {
        "sigunguId": "buyeo",
        "area": 134.9
      },
      {
        "sigunguId": "chuncheon",
        "area": 108.8
      },
      {
        "sigunguId": "damyang",
        "area": 56.8
      },
      {
        "sigunguId": "iksan",
        "area": 56.4
      },
      {
        "sigunguId": "eumseong",
        "area": 36.2
      },
      {
        "sigunguId": "cheongju",
        "area": 36.1
      },
      {
        "sigunguId": "chungju",
        "area": 34.4
      },
      {
        "sigunguId": "yesan",
        "area": 32
      }
    ]
  },
  "strawberry": {
    "items": [
      "DT_1AG25407 딸기_면적"
    ],
    "unit": "ha",
    "totalArea": 4002.3,
    "provinces": [
      {
        "provinceId": "gyeongnam",
        "area": 1854.5
      },
      {
        "provinceId": "chungnam",
        "area": 878.8
      },
      {
        "provinceId": "jeonnam",
        "area": 405.5
      },
      {
        "provinceId": "jeonbuk",
        "area": 328.7
      },
      {
        "provinceId": "gyeongbuk",
        "area": 265.7
      },
      {
        "provinceId": "gyeonggi",
        "area": 75.8
      },
      {
        "provinceId": "chungbuk",
        "area": 72.1
      },
      {
        "provinceId": "gangwon",
        "area": 38.4
      },
      {
        "provinceId": "sejong",
        "area": 33.6
      },
      {
        "provinceId": "jeju",
        "area": 16.9
      },
      {
        "provinceId": "busan",
        "area": 10.7
      },
      {
        "provinceId": "gwangju",
        "area": 8.7
      },
      {
        "provinceId": "incheon",
        "area": 7
      },
      {
        "provinceId": "daegu",
        "area": 5.3
      },
      {
        "provinceId": "ulsan",
        "area": 0.6
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "nonsan",
        "area": 598.5
      },
      {
        "sigunguId": "jinju",
        "area": 391.9
      },
      {
        "sigunguId": "miryang",
        "area": 336.5
      },
      {
        "sigunguId": "sancheong",
        "area": 322.9
      },
      {
        "sigunguId": "hadong",
        "area": 272.8
      },
      {
        "sigunguId": "damyang",
        "area": 211.3
      },
      {
        "sigunguId": "geochang",
        "area": 176.5
      },
      {
        "sigunguId": "goryeong",
        "area": 114.8
      },
      {
        "sigunguId": "iksan",
        "area": 99.7
      },
      {
        "sigunguId": "sacheon",
        "area": 98.9
      }
    ]
  },
  "paprika": {
    "items": [
      "DT_1AG25407 파프리카_면적"
    ],
    "unit": "ha",
    "totalArea": 404.3,
    "provinces": [
      {
        "provinceId": "gangwon",
        "area": 223.4
      },
      {
        "provinceId": "gyeongnam",
        "area": 128.3
      },
      {
        "provinceId": "jeonnam",
        "area": 25.8
      },
      {
        "provinceId": "jeonbuk",
        "area": 13.2
      },
      {
        "provinceId": "gyeonggi",
        "area": 5.8
      },
      {
        "provinceId": "gyeongbuk",
        "area": 4.2
      },
      {
        "provinceId": "chungnam",
        "area": 1.1
      },
      {
        "provinceId": "chungbuk",
        "area": 0.8
      },
      {
        "provinceId": "busan",
        "area": 0.8
      },
      {
        "provinceId": "gwangju",
        "area": 0.3
      },
      {
        "provinceId": "incheon",
        "area": 0.2
      },
      {
        "provinceId": "jeju",
        "area": 0.2
      },
      {
        "provinceId": "sejong",
        "area": 0.1
      },
      {
        "provinceId": "daejeon",
        "area": 0.1
      },
      {
        "provinceId": "seoul",
        "area": 0
      },
      {
        "provinceId": "daegu",
        "area": 0
      },
      {
        "provinceId": "ulsan",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "cheorwon",
        "area": 182.9
      },
      {
        "sigunguId": "jinju",
        "area": 40.2
      },
      {
        "sigunguId": "haman",
        "area": 25
      },
      {
        "sigunguId": "changwon",
        "area": 19.2
      },
      {
        "sigunguId": "pyeongchang",
        "area": 16.2
      },
      {
        "sigunguId": "gwangyang",
        "area": 13.3
      },
      {
        "sigunguId": "inje",
        "area": 11.7
      },
      {
        "sigunguId": "goseong-gn",
        "area": 10.5
      }
    ]
  },
  "apple": {
    "items": [
      "DT_1AG25411 사과_면적"
    ],
    "unit": "ha",
    "totalArea": 26368.9,
    "provinces": [
      {
        "provinceId": "gyeongbuk",
        "area": 15479.4
      },
      {
        "provinceId": "gyeongnam",
        "area": 2707
      },
      {
        "provinceId": "chungbuk",
        "area": 2690.3
      },
      {
        "provinceId": "jeonbuk",
        "area": 1564.6
      },
      {
        "provinceId": "chungnam",
        "area": 1260.6
      },
      {
        "provinceId": "gangwon",
        "area": 1234
      },
      {
        "provinceId": "gyeonggi",
        "area": 560.5
      },
      {
        "provinceId": "daegu",
        "area": 311.5
      },
      {
        "provinceId": "jeonnam",
        "area": 285.6
      },
      {
        "provinceId": "incheon",
        "area": 94
      },
      {
        "provinceId": "busan",
        "area": 94
      },
      {
        "provinceId": "sejong",
        "area": 34.3
      },
      {
        "provinceId": "ulsan",
        "area": 33.5
      },
      {
        "provinceId": "gwangju",
        "area": 17
      },
      {
        "provinceId": "jeju",
        "area": 2.6
      },
      {
        "provinceId": "seoul",
        "area": 0
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "cheongsong",
        "area": 3005.6
      },
      {
        "sigunguId": "yeongju",
        "area": 2212.7
      },
      {
        "sigunguId": "andong",
        "area": 2055.5
      },
      {
        "sigunguId": "mungyeong",
        "area": 1628
      },
      {
        "sigunguId": "uiseong",
        "area": 1426.3
      },
      {
        "sigunguId": "geochang",
        "area": 1374.6
      },
      {
        "sigunguId": "bonghwa",
        "area": 1226.3
      },
      {
        "sigunguId": "pohang",
        "area": 856.9
      },
      {
        "sigunguId": "chungju",
        "area": 837.3
      },
      {
        "sigunguId": "yesan",
        "area": 702.1
      }
    ]
  },
  "pear": {
    "items": [
      "DT_1AG25411 배_면적"
    ],
    "unit": "ha",
    "totalArea": 6971,
    "provinces": [
      {
        "provinceId": "jeonnam",
        "area": 1680
      },
      {
        "provinceId": "chungnam",
        "area": 1676.7
      },
      {
        "provinceId": "gyeonggi",
        "area": 1187.8
      },
      {
        "provinceId": "gyeongbuk",
        "area": 726.2
      },
      {
        "provinceId": "gyeongnam",
        "area": 397
      },
      {
        "provinceId": "jeonbuk",
        "area": 379.6
      },
      {
        "provinceId": "ulsan",
        "area": 263.3
      },
      {
        "provinceId": "chungbuk",
        "area": 183
      },
      {
        "provinceId": "gangwon",
        "area": 180.9
      },
      {
        "provinceId": "sejong",
        "area": 136
      },
      {
        "provinceId": "incheon",
        "area": 58.9
      },
      {
        "provinceId": "busan",
        "area": 49.1
      },
      {
        "provinceId": "gwangju",
        "area": 44
      },
      {
        "provinceId": "daegu",
        "area": 7.8
      },
      {
        "provinceId": "jeju",
        "area": 0.7
      },
      {
        "provinceId": "seoul",
        "area": 0
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "naju",
        "area": 1148
      },
      {
        "sigunguId": "cheonan",
        "area": 808.9
      },
      {
        "sigunguId": "asan",
        "area": 475.5
      },
      {
        "sigunguId": "anseong",
        "area": 407.8
      },
      {
        "sigunguId": "sangju",
        "area": 399.7
      },
      {
        "sigunguId": "ulju",
        "area": 263.3
      },
      {
        "sigunguId": "pyeongtaek",
        "area": 251.9
      },
      {
        "sigunguId": "jinju",
        "area": 161.8
      },
      {
        "sigunguId": "sejong-si",
        "area": 136
      },
      {
        "sigunguId": "yeongam",
        "area": 134.1
      }
    ]
  },
  "peach": {
    "items": [
      "DT_1AG25411 복숭아_면적"
    ],
    "unit": "ha",
    "totalArea": 15016,
    "provinces": [
      {
        "provinceId": "gyeongbuk",
        "area": 7299.2
      },
      {
        "provinceId": "chungbuk",
        "area": 3486.5
      },
      {
        "provinceId": "jeonbuk",
        "area": 895.8
      },
      {
        "provinceId": "gyeonggi",
        "area": 780.7
      },
      {
        "provinceId": "jeonnam",
        "area": 624.5
      },
      {
        "provinceId": "gyeongnam",
        "area": 579.4
      },
      {
        "provinceId": "gangwon",
        "area": 494.1
      },
      {
        "provinceId": "sejong",
        "area": 310.5
      },
      {
        "provinceId": "chungnam",
        "area": 255.7
      },
      {
        "provinceId": "daegu",
        "area": 157.1
      },
      {
        "provinceId": "busan",
        "area": 56.7
      },
      {
        "provinceId": "gwangju",
        "area": 33.4
      },
      {
        "provinceId": "incheon",
        "area": 20.5
      },
      {
        "provinceId": "ulsan",
        "area": 16
      },
      {
        "provinceId": "jeju",
        "area": 5.9
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "gyeongsan",
        "area": 1685.6
      },
      {
        "sigunguId": "yeongcheon",
        "area": 1538.8
      },
      {
        "sigunguId": "eumseong",
        "area": 999.8
      },
      {
        "sigunguId": "chungju",
        "area": 949.5
      },
      {
        "sigunguId": "cheongdo",
        "area": 943.9
      },
      {
        "sigunguId": "gimcheon",
        "area": 749.8
      },
      {
        "sigunguId": "yeongdong",
        "area": 746.2
      },
      {
        "sigunguId": "uiseong",
        "area": 697
      },
      {
        "sigunguId": "sangju",
        "area": 577.1
      },
      {
        "sigunguId": "icheon",
        "area": 475
      }
    ]
  },
  "persimmon": {
    "items": [
      "DT_1AG25411 단감_면적",
      "DT_1AG25411 떫은감_면적"
    ],
    "unit": "ha",
    "totalArea": 18829.1,
    "provinces": [
      {
        "provinceId": "gyeongnam",
        "area": 7304.5
      },
      {
        "provinceId": "gyeongbuk",
        "area": 4071.5
      },
      {
        "provinceId": "jeonnam",
        "area": 3971.6
      },
      {
        "provinceId": "jeonbuk",
        "area": 1068.4
      },
      {
        "provinceId": "chungbuk",
        "area": 504.2
      },
      {
        "provinceId": "chungnam",
        "area": 493.6
      },
      {
        "provinceId": "busan",
        "area": 433
      },
      {
        "provinceId": "gwangju",
        "area": 242.5
      },
      {
        "provinceId": "gyeonggi",
        "area": 175
      },
      {
        "provinceId": "gangwon",
        "area": 172.6
      },
      {
        "provinceId": "ulsan",
        "area": 125.3
      },
      {
        "provinceId": "daegu",
        "area": 94.9
      },
      {
        "provinceId": "jeju",
        "area": 68
      },
      {
        "provinceId": "incheon",
        "area": 63.6
      },
      {
        "provinceId": "sejong",
        "area": 40.4
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "changwon",
        "area": 1948.7
      },
      {
        "sigunguId": "sangju",
        "area": 1309.7
      },
      {
        "sigunguId": "cheongdo",
        "area": 1269.5
      },
      {
        "sigunguId": "jinju",
        "area": 917.7
      },
      {
        "sigunguId": "gimhae",
        "area": 772.7
      },
      {
        "sigunguId": "sancheong",
        "area": 705.5
      },
      {
        "sigunguId": "hadong",
        "area": 636.7
      },
      {
        "sigunguId": "miryang",
        "area": 617.2
      },
      {
        "sigunguId": "suncheon",
        "area": 604.1
      },
      {
        "sigunguId": "gwangyang",
        "area": 596.1
      }
    ]
  },
  "grape": {
    "items": [
      "DT_1AG25411 노지 포도_면적",
      "DT_1AG25411 시설 포도_면적"
    ],
    "unit": "ha",
    "totalArea": 10919,
    "provinces": [
      {
        "provinceId": "gyeongbuk",
        "area": 6286.3
      },
      {
        "provinceId": "chungbuk",
        "area": 1312.2
      },
      {
        "provinceId": "gyeonggi",
        "area": 1174
      },
      {
        "provinceId": "chungnam",
        "area": 612.7
      },
      {
        "provinceId": "jeonbuk",
        "area": 599.4
      },
      {
        "provinceId": "gyeongnam",
        "area": 339.1
      },
      {
        "provinceId": "jeonnam",
        "area": 209.4
      },
      {
        "provinceId": "gangwon",
        "area": 146.5
      },
      {
        "provinceId": "incheon",
        "area": 125.6
      },
      {
        "provinceId": "sejong",
        "area": 31.2
      },
      {
        "provinceId": "daegu",
        "area": 28.8
      },
      {
        "provinceId": "busan",
        "area": 20.4
      },
      {
        "provinceId": "jeju",
        "area": 18.2
      },
      {
        "provinceId": "gwangju",
        "area": 10.1
      },
      {
        "provinceId": "ulsan",
        "area": 5.1
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "gimcheon",
        "area": 2174.1
      },
      {
        "sigunguId": "sangju",
        "area": 1732.9
      },
      {
        "sigunguId": "yeongcheon",
        "area": 1087.6
      },
      {
        "sigunguId": "yeongdong",
        "area": 1013.6
      },
      {
        "sigunguId": "gyeongsan",
        "area": 743.8
      },
      {
        "sigunguId": "hwaseong",
        "area": 460.7
      },
      {
        "sigunguId": "cheonan",
        "area": 305
      },
      {
        "sigunguId": "namwon",
        "area": 302
      },
      {
        "sigunguId": "okcheon",
        "area": 173.1
      },
      {
        "sigunguId": "gumi",
        "area": 166.9
      }
    ]
  },
  "citrus": {
    "items": [
      "DT_1AG25411 노지 감귤_면적",
      "DT_1AG25411 시설 감귤_면적"
    ],
    "unit": "ha",
    "totalArea": 15962.1,
    "provinces": [
      {
        "provinceId": "jeju",
        "area": 15676.5
      },
      {
        "provinceId": "jeonnam",
        "area": 112.8
      },
      {
        "provinceId": "gyeongnam",
        "area": 37.1
      },
      {
        "provinceId": "gyeonggi",
        "area": 34.3
      },
      {
        "provinceId": "jeonbuk",
        "area": 26.3
      },
      {
        "provinceId": "gyeongbuk",
        "area": 24.7
      },
      {
        "provinceId": "chungnam",
        "area": 19.5
      },
      {
        "provinceId": "busan",
        "area": 11.2
      },
      {
        "provinceId": "chungbuk",
        "area": 8.3
      },
      {
        "provinceId": "incheon",
        "area": 3.6
      },
      {
        "provinceId": "sejong",
        "area": 3.3
      },
      {
        "provinceId": "gwangju",
        "area": 2.2
      },
      {
        "provinceId": "gangwon",
        "area": 1.4
      },
      {
        "provinceId": "ulsan",
        "area": 0.5
      },
      {
        "provinceId": "daegu",
        "area": 0.3
      },
      {
        "provinceId": "daejeon",
        "area": 0.1
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "seogwipo",
        "area": 8911
      },
      {
        "sigunguId": "jeju-si",
        "area": 6765.5
      }
    ]
  },
  "plum": {
    "items": [
      "DT_1AG25411 자두_면적"
    ],
    "unit": "ha",
    "totalArea": 4151.7,
    "provinces": [
      {
        "provinceId": "gyeongbuk",
        "area": 3005
      },
      {
        "provinceId": "daegu",
        "area": 299.8
      },
      {
        "provinceId": "chungbuk",
        "area": 257.4
      },
      {
        "provinceId": "gyeongnam",
        "area": 204.3
      },
      {
        "provinceId": "gangwon",
        "area": 88.1
      },
      {
        "provinceId": "gyeonggi",
        "area": 76.5
      },
      {
        "provinceId": "jeonnam",
        "area": 74.3
      },
      {
        "provinceId": "jeonbuk",
        "area": 45.7
      },
      {
        "provinceId": "chungnam",
        "area": 42.6
      },
      {
        "provinceId": "busan",
        "area": 26.2
      },
      {
        "provinceId": "sejong",
        "area": 13.1
      },
      {
        "provinceId": "incheon",
        "area": 7.5
      },
      {
        "provinceId": "gwangju",
        "area": 4.6
      },
      {
        "provinceId": "ulsan",
        "area": 4.2
      },
      {
        "provinceId": "jeju",
        "area": 2.2
      },
      {
        "provinceId": "seoul",
        "area": 0.2
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "uiseong",
        "area": 926.5
      },
      {
        "sigunguId": "gimcheon",
        "area": 832.4
      },
      {
        "sigunguId": "yeongcheon",
        "area": 299.1
      },
      {
        "sigunguId": "gunwi",
        "area": 269.5
      },
      {
        "sigunguId": "gyeongsan",
        "area": 256.4
      },
      {
        "sigunguId": "yeongdong",
        "area": 120.1
      },
      {
        "sigunguId": "gumi",
        "area": 101.8
      },
      {
        "sigunguId": "andong",
        "area": 92.8
      },
      {
        "sigunguId": "cheongsong",
        "area": 79.4
      },
      {
        "sigunguId": "chungju",
        "area": 55.8
      }
    ]
  },
  "maesil": {
    "items": [
      "DT_1AG25411 매실_면적"
    ],
    "unit": "ha",
    "totalArea": 4006.5,
    "provinces": [
      {
        "provinceId": "jeonnam",
        "area": 1724
      },
      {
        "provinceId": "gyeongnam",
        "area": 973.1
      },
      {
        "provinceId": "gyeonggi",
        "area": 262.6
      },
      {
        "provinceId": "gyeongbuk",
        "area": 201.4
      },
      {
        "provinceId": "jeonbuk",
        "area": 177.9
      },
      {
        "provinceId": "chungnam",
        "area": 159.3
      },
      {
        "provinceId": "busan",
        "area": 147.4
      },
      {
        "provinceId": "chungbuk",
        "area": 113.1
      },
      {
        "provinceId": "gangwon",
        "area": 67.7
      },
      {
        "provinceId": "jeju",
        "area": 51.8
      },
      {
        "provinceId": "incheon",
        "area": 45.1
      },
      {
        "provinceId": "gwangju",
        "area": 27.7
      },
      {
        "provinceId": "sejong",
        "area": 26.5
      },
      {
        "provinceId": "daegu",
        "area": 14.5
      },
      {
        "provinceId": "ulsan",
        "area": 14.4
      },
      {
        "provinceId": "seoul",
        "area": 0
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "gwangyang",
        "area": 676.9
      },
      {
        "sigunguId": "suncheon",
        "area": 579
      },
      {
        "sigunguId": "hadong",
        "area": 313.9
      },
      {
        "sigunguId": "jinju",
        "area": 180.9
      },
      {
        "sigunguId": "changwon",
        "area": 113.3
      },
      {
        "sigunguId": "gurye",
        "area": 103.2
      },
      {
        "sigunguId": "gokseong",
        "area": 75.1
      },
      {
        "sigunguId": "geoje",
        "area": 64
      },
      {
        "sigunguId": "yeosu",
        "area": 61.3
      },
      {
        "sigunguId": "yangsan",
        "area": 56.1
      }
    ]
  },
  "blueberry": {
    "items": [
      "DT_1AG25411 블루베리_면적"
    ],
    "unit": "ha",
    "totalArea": 2481.8,
    "provinces": [
      {
        "provinceId": "gyeongnam",
        "area": 406.6
      },
      {
        "provinceId": "jeonbuk",
        "area": 374.2
      },
      {
        "provinceId": "chungnam",
        "area": 281
      },
      {
        "provinceId": "gyeonggi",
        "area": 278.8
      },
      {
        "provinceId": "gyeongbuk",
        "area": 275.5
      },
      {
        "provinceId": "chungbuk",
        "area": 262.1
      },
      {
        "provinceId": "jeonnam",
        "area": 261.4
      },
      {
        "provinceId": "gangwon",
        "area": 133.9
      },
      {
        "provinceId": "jeju",
        "area": 76.5
      },
      {
        "provinceId": "busan",
        "area": 51.9
      },
      {
        "provinceId": "incheon",
        "area": 20
      },
      {
        "provinceId": "gwangju",
        "area": 18.8
      },
      {
        "provinceId": "ulsan",
        "area": 16.8
      },
      {
        "provinceId": "sejong",
        "area": 12.3
      },
      {
        "provinceId": "daegu",
        "area": 12
      },
      {
        "provinceId": "daejeon",
        "area": 0
      },
      {
        "provinceId": "seoul",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "yeongdong",
        "area": 88.5
      },
      {
        "sigunguId": "sunchang",
        "area": 78
      },
      {
        "sigunguId": "damyang",
        "area": 75
      },
      {
        "sigunguId": "gimhae",
        "area": 68.8
      },
      {
        "sigunguId": "gochang",
        "area": 61.8
      },
      {
        "sigunguId": "jeju-si",
        "area": 54.2
      },
      {
        "sigunguId": "cheongju",
        "area": 48.7
      },
      {
        "sigunguId": "jinju",
        "area": 48.6
      },
      {
        "sigunguId": "pyeongtaek",
        "area": 40.8
      },
      {
        "sigunguId": "cheonan",
        "area": 40
      }
    ]
  },
  "chestnut": {
    "items": [
      "DT_1AG25411 밤_면적"
    ],
    "unit": "ha",
    "totalArea": 13390.1,
    "provinces": [
      {
        "provinceId": "chungnam",
        "area": 7891.8
      },
      {
        "provinceId": "gyeongnam",
        "area": 2041.8
      },
      {
        "provinceId": "jeonnam",
        "area": 1228.9
      },
      {
        "provinceId": "chungbuk",
        "area": 974.4
      },
      {
        "provinceId": "jeonbuk",
        "area": 303.7
      },
      {
        "provinceId": "sejong",
        "area": 285.1
      },
      {
        "provinceId": "gyeonggi",
        "area": 235.9
      },
      {
        "provinceId": "gangwon",
        "area": 188.8
      },
      {
        "provinceId": "gyeongbuk",
        "area": 137.1
      },
      {
        "provinceId": "busan",
        "area": 46.7
      },
      {
        "provinceId": "incheon",
        "area": 33
      },
      {
        "provinceId": "daegu",
        "area": 11.6
      },
      {
        "provinceId": "ulsan",
        "area": 7.1
      },
      {
        "provinceId": "gwangju",
        "area": 3.1
      },
      {
        "provinceId": "jeju",
        "area": 0.9
      },
      {
        "provinceId": "seoul",
        "area": 0.2
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "gongju",
        "area": 3297.3
      },
      {
        "sigunguId": "buyeo",
        "area": 2902.4
      },
      {
        "sigunguId": "cheongyang",
        "area": 1301.8
      },
      {
        "sigunguId": "chungju",
        "area": 767.1
      },
      {
        "sigunguId": "hadong",
        "area": 666.6
      },
      {
        "sigunguId": "gwangyang",
        "area": 509.1
      },
      {
        "sigunguId": "hamyang",
        "area": 383
      },
      {
        "sigunguId": "gurye",
        "area": 294.7
      },
      {
        "sigunguId": "suncheon",
        "area": 290.8
      },
      {
        "sigunguId": "sejong-si",
        "area": 285.1
      }
    ]
  },
  "walnut": {
    "items": [
      "DT_1AG25411 호두_면적"
    ],
    "unit": "ha",
    "totalArea": 2368.7,
    "provinces": [
      {
        "provinceId": "gyeongbuk",
        "area": 840.3
      },
      {
        "provinceId": "chungbuk",
        "area": 560.6
      },
      {
        "provinceId": "chungnam",
        "area": 220.2
      },
      {
        "provinceId": "jeonbuk",
        "area": 150.9
      },
      {
        "provinceId": "gyeongnam",
        "area": 125.2
      },
      {
        "provinceId": "gangwon",
        "area": 124.8
      },
      {
        "provinceId": "jeonnam",
        "area": 124.7
      },
      {
        "provinceId": "gyeonggi",
        "area": 120.8
      },
      {
        "provinceId": "sejong",
        "area": 28.2
      },
      {
        "provinceId": "daegu",
        "area": 24.7
      },
      {
        "provinceId": "busan",
        "area": 20.5
      },
      {
        "provinceId": "incheon",
        "area": 13.9
      },
      {
        "provinceId": "jeju",
        "area": 5.3
      },
      {
        "provinceId": "gwangju",
        "area": 4.4
      },
      {
        "provinceId": "ulsan",
        "area": 4.1
      },
      {
        "provinceId": "seoul",
        "area": 0.1
      },
      {
        "provinceId": "daejeon",
        "area": 0
      }
    ],
    "top": [
      {
        "sigunguId": "yeongdong",
        "area": 257
      },
      {
        "sigunguId": "gimcheon",
        "area": 242.9
      },
      {
        "sigunguId": "yecheon",
        "area": 137.4
      },
      {
        "sigunguId": "cheonan",
        "area": 94
      },
      {
        "sigunguId": "yeongju",
        "area": 61.9
      },
      {
        "sigunguId": "okcheon",
        "area": 60.9
      },
      {
        "sigunguId": "andong",
        "area": 60.3
      },
      {
        "sigunguId": "chungju",
        "area": 55.8
      },
      {
        "sigunguId": "cheongju",
        "area": 54.8
      },
      {
        "sigunguId": "gumi",
        "area": 54.3
      }
    ]
  }
};

/** 주소지 쏠림으로 상위 목록에서 뺀 시·군·구 id → { rice: 벼만, all: 전부 } */
export const CROP_SIGUNGU_RESIDENCE_SKEW: Record<string, { rice: boolean; all: boolean }> = {
  "jongno": {
    "rice": true,
    "all": true
  },
  "jung-gu-seoul": {
    "rice": true,
    "all": true
  },
  "yongsan": {
    "rice": true,
    "all": true
  },
  "seongdong": {
    "rice": true,
    "all": true
  },
  "gwangjin": {
    "rice": true,
    "all": true
  },
  "dongdaemun": {
    "rice": true,
    "all": true
  },
  "jungnang": {
    "rice": true,
    "all": true
  },
  "seongbuk": {
    "rice": true,
    "all": true
  },
  "gangbuk": {
    "rice": true,
    "all": true
  },
  "dobong": {
    "rice": true,
    "all": true
  },
  "nowon": {
    "rice": true,
    "all": true
  },
  "eunpyeong": {
    "rice": true,
    "all": true
  },
  "seodaemun": {
    "rice": true,
    "all": true
  },
  "mapo": {
    "rice": true,
    "all": true
  },
  "yangcheon": {
    "rice": true,
    "all": true
  },
  "gangseo": {
    "rice": true,
    "all": true
  },
  "guro": {
    "rice": true,
    "all": true
  },
  "geumcheon": {
    "rice": true,
    "all": true
  },
  "yeongdeungpo": {
    "rice": true,
    "all": true
  },
  "dongjak": {
    "rice": true,
    "all": true
  },
  "gwanak": {
    "rice": true,
    "all": true
  },
  "seocho": {
    "rice": true,
    "all": true
  },
  "gangnam": {
    "rice": true,
    "all": true
  },
  "songpa": {
    "rice": true,
    "all": true
  },
  "gangdong": {
    "rice": true,
    "all": true
  },
  "suwon": {
    "rice": true,
    "all": true
  },
  "seongnam": {
    "rice": true,
    "all": true
  },
  "uijeongbu": {
    "rice": true,
    "all": true
  },
  "anyang": {
    "rice": true,
    "all": true
  },
  "bucheon": {
    "rice": false,
    "all": true
  },
  "gwangmyeong": {
    "rice": true,
    "all": false
  },
  "dongducheon": {
    "rice": true,
    "all": false
  },
  "gwacheon": {
    "rice": true,
    "all": false
  },
  "guri": {
    "rice": true,
    "all": true
  },
  "osan": {
    "rice": true,
    "all": true
  },
  "gunpo": {
    "rice": true,
    "all": true
  },
  "uiwang": {
    "rice": true,
    "all": false
  },
  "hanam": {
    "rice": true,
    "all": false
  },
  "taebaek": {
    "rice": true,
    "all": false
  },
  "dong-gu-daejeon": {
    "rice": true,
    "all": true
  },
  "jung-gu-daejeon": {
    "rice": true,
    "all": true
  },
  "seo-gu-daejeon": {
    "rice": true,
    "all": true
  },
  "yuseong": {
    "rice": true,
    "all": true
  },
  "daedeok": {
    "rice": true,
    "all": true
  },
  "dong-gu-gwangju": {
    "rice": true,
    "all": true
  },
  "seo-gu-gwangju": {
    "rice": true,
    "all": true
  },
  "nam-gu-gwangju": {
    "rice": true,
    "all": true
  },
  "buk-gu-gwangju": {
    "rice": true,
    "all": true
  },
  "mokpo": {
    "rice": true,
    "all": true
  },
  "jung-gu-daegu": {
    "rice": true,
    "all": true
  },
  "dong-gu-daegu": {
    "rice": true,
    "all": true
  },
  "seo-gu-daegu": {
    "rice": true,
    "all": true
  },
  "nam-gu-daegu": {
    "rice": true,
    "all": true
  },
  "buk-gu-daegu": {
    "rice": true,
    "all": true
  },
  "suseong": {
    "rice": true,
    "all": true
  },
  "dalseo": {
    "rice": true,
    "all": true
  },
  "jung-gu-ulsan": {
    "rice": true,
    "all": true
  },
  "nam-gu-ulsan": {
    "rice": true,
    "all": true
  },
  "dong-gu-ulsan": {
    "rice": true,
    "all": true
  },
  "buk-gu-ulsan": {
    "rice": true,
    "all": true
  },
  "ulleung": {
    "rice": true,
    "all": false
  },
  "jeju-si": {
    "rice": true,
    "all": false
  }
};
