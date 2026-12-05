/**
 * 시·군·구·구 '주요 작물' — 2025 농림어업총조사 재배면적 (scripts/collect-sigungu-main-crops.ts 가 생성, 손으로 고치지 않는다)
 *
 * 규칙: 그 단위 안에서 재배면적 큰 순 최대 3개, 각 10ha 이상. 대상은 총조사에 항목이 있는 우리 작물
 * 37종(crop-sigungu-tables.ts). 원천: 국가데이터처 KOSIS orgId 101 DT_1AG25401·25402·25403·25407·25411(경지면적 DT_1EB002),
 * 2025-12-01 기준. 수집 때 항목 이름·단위·짝·원천 시·도 = 시·군·구 합·시 = 구 합을 확인했다. 수집일: 2026-12-05
 * 값은 농가 주소지 기준(경작지가 다른 시·군·구에 있을 수 있다). 실제 경지면적(DT_1EB002 2025)보다
 * 크게 넓게 잡힌 단위는 벼(벼 ÷ 논 > 1.6) 또는 전체(37개 작물 ÷ 경지 > 1.3)를 뺐다(MAIN_CROPS_RESIDENCE_SKEW, 구는 부모 시 판정).
 * 표에 없는 단위(인천·화성 2026 신설 구)는 키가 없다 — 화면은 '자료 없음'.
 */

export interface MainCropEntry {
  cropId: string;
  /** CROPS.name */
  crop: string;
  /** 2025 재배면적 (ha) */
  areaHa: number;
}

export const MAIN_CROPS_SOURCE = "2025 농림어업총조사(국가데이터처)";
export const MAIN_CROP_RULE = { maxCrops: 3, minAreaHa: 10, riceSkewMax: 1.6, allSkewMax: 1.3, cropCount: 37 } as const;
/** 시·군·구가 전부 '전체' 쏠림인 시·도 id */
export const MAIN_CROPS_SKEWED_PROVINCES: readonly string[] = ["seoul","daejeon"];

export interface ResidenceSkew {
  /** 판정한 경지면적 원천 단위(광역시 자치구는 'OO군외' 묶음, 서울·대전은 시·도 전체) */
  landUnit: string;
  /** 벼를 뺐다(총조사 벼 ÷ 실제 논 > 1.6) */
  rice: boolean;
  /** 작물을 전부 뺐다(총조사 37개 작물 ÷ 실제 경지 > 1.3) */
  all: boolean;
  /** null = 논(경지) 0 */
  riceRatio: number | null;
  allRatio: number | null;
}

/** 주소지 쏠림으로 작물을 뺀 시·군·구·구 id → 판정 */
export const MAIN_CROPS_RESIDENCE_SKEW: Record<string, ResidenceSkew> = {
  "jongno": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "jung-gu-seoul": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "yongsan": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "seongdong": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "gwangjin": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "dongdaemun": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "jungnang": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "seongbuk": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "gangbuk": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "dobong": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "nowon": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "eunpyeong": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "seodaemun": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "mapo": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "yangcheon": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "gangseo": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "guro": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "geumcheon": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "yeongdeungpo": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "dongjak": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "gwanak": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "seocho": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "gangnam": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "songpa": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "gangdong": {
    "landUnit": "서울 전체",
    "rice": true,
    "all": true,
    "riceRatio": 10.21,
    "allRatio": 8.18
  },
  "suwon": {
    "landUnit": "수원시",
    "rice": true,
    "all": true,
    "riceRatio": 3.22,
    "allRatio": 2.46
  },
  "seongnam": {
    "landUnit": "성남시",
    "rice": true,
    "all": true,
    "riceRatio": 54.02,
    "allRatio": 2.3
  },
  "uijeongbu": {
    "landUnit": "의정부시",
    "rice": true,
    "all": true,
    "riceRatio": 4.42,
    "allRatio": 3.87
  },
  "anyang": {
    "landUnit": "안양시",
    "rice": true,
    "all": true,
    "riceRatio": null,
    "allRatio": 20.65
  },
  "bucheon": {
    "landUnit": "부천시",
    "rice": false,
    "all": true,
    "riceRatio": 1.39,
    "allRatio": 1.56
  },
  "gwangmyeong": {
    "landUnit": "광명시",
    "rice": true,
    "all": false,
    "riceRatio": 2.11,
    "allRatio": 1.11
  },
  "dongducheon": {
    "landUnit": "동두천시",
    "rice": true,
    "all": false,
    "riceRatio": 8.28,
    "allRatio": 0.96
  },
  "gwacheon": {
    "landUnit": "과천시",
    "rice": true,
    "all": false,
    "riceRatio": 16.17,
    "allRatio": 0.6
  },
  "guri": {
    "landUnit": "구리시",
    "rice": true,
    "all": true,
    "riceRatio": null,
    "allRatio": 1.59
  },
  "osan": {
    "landUnit": "오산시",
    "rice": true,
    "all": true,
    "riceRatio": 2.22,
    "allRatio": 2.04
  },
  "gunpo": {
    "landUnit": "군포시",
    "rice": true,
    "all": true,
    "riceRatio": 2.13,
    "allRatio": 1.7
  },
  "uiwang": {
    "landUnit": "의왕시",
    "rice": true,
    "all": false,
    "riceRatio": 20.64,
    "allRatio": 1.04
  },
  "hanam": {
    "landUnit": "하남시",
    "rice": true,
    "all": false,
    "riceRatio": 4.09,
    "allRatio": 0.79
  },
  "taebaek": {
    "landUnit": "태백시",
    "rice": true,
    "all": false,
    "riceRatio": null,
    "allRatio": 0.57
  },
  "dong-gu-daejeon": {
    "landUnit": "대전 전체",
    "rice": true,
    "all": true,
    "riceRatio": 1.93,
    "allRatio": 1.51
  },
  "jung-gu-daejeon": {
    "landUnit": "대전 전체",
    "rice": true,
    "all": true,
    "riceRatio": 1.93,
    "allRatio": 1.51
  },
  "seo-gu-daejeon": {
    "landUnit": "대전 전체",
    "rice": true,
    "all": true,
    "riceRatio": 1.93,
    "allRatio": 1.51
  },
  "yuseong": {
    "landUnit": "대전 전체",
    "rice": true,
    "all": true,
    "riceRatio": 1.93,
    "allRatio": 1.51
  },
  "daedeok": {
    "landUnit": "대전 전체",
    "rice": true,
    "all": true,
    "riceRatio": 1.93,
    "allRatio": 1.51
  },
  "dong-gu-gwangju": {
    "landUnit": "광주 광산구외",
    "rice": true,
    "all": true,
    "riceRatio": 1.71,
    "allRatio": 1.55
  },
  "seo-gu-gwangju": {
    "landUnit": "광주 광산구외",
    "rice": true,
    "all": true,
    "riceRatio": 1.71,
    "allRatio": 1.55
  },
  "nam-gu-gwangju": {
    "landUnit": "광주 광산구외",
    "rice": true,
    "all": true,
    "riceRatio": 1.71,
    "allRatio": 1.55
  },
  "buk-gu-gwangju": {
    "landUnit": "광주 광산구외",
    "rice": true,
    "all": true,
    "riceRatio": 1.71,
    "allRatio": 1.55
  },
  "mokpo": {
    "landUnit": "목포시",
    "rice": true,
    "all": true,
    "riceRatio": 5.94,
    "allRatio": 2.66
  },
  "jung-gu-daegu": {
    "landUnit": "대구 달성군외",
    "rice": true,
    "all": true,
    "riceRatio": 4.92,
    "allRatio": 2.88
  },
  "dong-gu-daegu": {
    "landUnit": "대구 달성군외",
    "rice": true,
    "all": true,
    "riceRatio": 4.92,
    "allRatio": 2.88
  },
  "seo-gu-daegu": {
    "landUnit": "대구 달성군외",
    "rice": true,
    "all": true,
    "riceRatio": 4.92,
    "allRatio": 2.88
  },
  "nam-gu-daegu": {
    "landUnit": "대구 달성군외",
    "rice": true,
    "all": true,
    "riceRatio": 4.92,
    "allRatio": 2.88
  },
  "buk-gu-daegu": {
    "landUnit": "대구 달성군외",
    "rice": true,
    "all": true,
    "riceRatio": 4.92,
    "allRatio": 2.88
  },
  "suseong": {
    "landUnit": "대구 달성군외",
    "rice": true,
    "all": true,
    "riceRatio": 4.92,
    "allRatio": 2.88
  },
  "dalseo": {
    "landUnit": "대구 달성군외",
    "rice": true,
    "all": true,
    "riceRatio": 4.92,
    "allRatio": 2.88
  },
  "jung-gu-ulsan": {
    "landUnit": "울산 울주군외",
    "rice": true,
    "all": true,
    "riceRatio": 2.62,
    "allRatio": 1.44
  },
  "nam-gu-ulsan": {
    "landUnit": "울산 울주군외",
    "rice": true,
    "all": true,
    "riceRatio": 2.62,
    "allRatio": 1.44
  },
  "dong-gu-ulsan": {
    "landUnit": "울산 울주군외",
    "rice": true,
    "all": true,
    "riceRatio": 2.62,
    "allRatio": 1.44
  },
  "buk-gu-ulsan": {
    "landUnit": "울산 울주군외",
    "rice": true,
    "all": true,
    "riceRatio": 2.62,
    "allRatio": 1.44
  },
  "ulleung": {
    "landUnit": "울릉군",
    "rice": true,
    "all": false,
    "riceRatio": null,
    "allRatio": 0.03
  },
  "jeju-si": {
    "landUnit": "제주시",
    "rice": true,
    "all": false,
    "riceRatio": null,
    "allRatio": 0.5
  },
  "jangan-gu": {
    "landUnit": "수원시",
    "rice": true,
    "all": true,
    "riceRatio": 3.22,
    "allRatio": 2.46
  },
  "gwonseon-gu": {
    "landUnit": "수원시",
    "rice": true,
    "all": true,
    "riceRatio": 3.22,
    "allRatio": 2.46
  },
  "paldal-gu": {
    "landUnit": "수원시",
    "rice": true,
    "all": true,
    "riceRatio": 3.22,
    "allRatio": 2.46
  },
  "yeongtong-gu": {
    "landUnit": "수원시",
    "rice": true,
    "all": true,
    "riceRatio": 3.22,
    "allRatio": 2.46
  },
  "sujeong-gu": {
    "landUnit": "성남시",
    "rice": true,
    "all": true,
    "riceRatio": 54.02,
    "allRatio": 2.3
  },
  "jungwon-gu": {
    "landUnit": "성남시",
    "rice": true,
    "all": true,
    "riceRatio": 54.02,
    "allRatio": 2.3
  },
  "bundang-gu": {
    "landUnit": "성남시",
    "rice": true,
    "all": true,
    "riceRatio": 54.02,
    "allRatio": 2.3
  },
  "manan-gu": {
    "landUnit": "안양시",
    "rice": true,
    "all": true,
    "riceRatio": null,
    "allRatio": 20.65
  },
  "dongan-gu": {
    "landUnit": "안양시",
    "rice": true,
    "all": true,
    "riceRatio": null,
    "allRatio": 20.65
  },
  "wonmi-gu": {
    "landUnit": "부천시",
    "rice": false,
    "all": true,
    "riceRatio": 1.39,
    "allRatio": 1.56
  },
  "sosa-gu": {
    "landUnit": "부천시",
    "rice": false,
    "all": true,
    "riceRatio": 1.39,
    "allRatio": 1.56
  },
  "ojeong-gu": {
    "landUnit": "부천시",
    "rice": false,
    "all": true,
    "riceRatio": 1.39,
    "allRatio": 1.56
  }
};

/** SIGUNGUS.id → 주요 작물 */
export const SIGUNGU_MAIN_CROPS: Record<string, MainCropEntry[]> = {
  "jongno": [],
  "jung-gu-seoul": [],
  "yongsan": [],
  "seongdong": [],
  "gwangjin": [],
  "dongdaemun": [],
  "jungnang": [],
  "seongbuk": [],
  "gangbuk": [],
  "dobong": [],
  "nowon": [],
  "eunpyeong": [],
  "seodaemun": [],
  "mapo": [],
  "yangcheon": [],
  "gangseo": [],
  "guro": [],
  "geumcheon": [],
  "yeongdeungpo": [],
  "dongjak": [],
  "gwanak": [],
  "seocho": [],
  "gangnam": [],
  "songpa": [],
  "gangdong": [],
  "michuhol": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 85
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 23.8
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 16.7
    }
  ],
  "yeonsu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 185.3
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 43.4
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 20.5
    }
  ],
  "namdong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 219.9
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 48
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 42.2
    }
  ],
  "bupyeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 240.7
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 25.2
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 19.2
    }
  ],
  "gyeyang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 304.2
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 24.9
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 23.6
    }
  ],
  "ganghwa": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 6998.9
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 363.9
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 240.8
    }
  ],
  "ongjin": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 773.9
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 97.4
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 55.8
    }
  ],
  "suwon": [],
  "seongnam": [],
  "uijeongbu": [],
  "anyang": [],
  "bucheon": [],
  "gwangmyeong": [
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 31.8
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 21
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 18.9
    }
  ],
  "pyeongtaek": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 8337.9
    },
    {
      "cropId": "pear",
      "crop": "배",
      "areaHa": 251.9
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 251.6
    }
  ],
  "dongducheon": [
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 64.4
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 44.7
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 22.9
    }
  ],
  "ansan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 551.6
    },
    {
      "cropId": "grape",
      "crop": "포도",
      "areaHa": 144
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 57
    }
  ],
  "goyang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1152.7
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 198.6
    },
    {
      "cropId": "spinach",
      "crop": "시금치",
      "areaHa": 141.5
    }
  ],
  "gwacheon": [],
  "guri": [],
  "namyangju": [
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 244.4
    },
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 233.5
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 152.2
    }
  ],
  "osan": [],
  "siheung": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 601.4
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 71.1
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 61
    }
  ],
  "gunpo": [],
  "uiwang": [
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 24.9
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 18.1
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 17.4
    }
  ],
  "hanam": [
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 36.9
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 32.1
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 24.8
    }
  ],
  "yongin": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3104.4
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 293.5
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 213.1
    }
  ],
  "paju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 5348.5
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 1005.1
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 395.2
    }
  ],
  "icheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 5637.7
    },
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 475
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 444.7
    }
  ],
  "anseong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 5247.8
    },
    {
      "cropId": "pear",
      "crop": "배",
      "areaHa": 407.8
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 376.4
    }
  ],
  "gimpo": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3464.8
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 134.2
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 133.5
    }
  ],
  "hwaseong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 8179.7
    },
    {
      "cropId": "grape",
      "crop": "포도",
      "areaHa": 460.7
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 361.6
    }
  ],
  "gwangju-gg": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 581.4
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 155.1
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 140.6
    }
  ],
  "yangju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 980
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 198.5
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 195.1
    }
  ],
  "pocheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2138.1
    },
    {
      "cropId": "spinach",
      "crop": "시금치",
      "areaHa": 544.4
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 496.8
    }
  ],
  "yeoju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 5728
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 1172.2
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 268.2
    }
  ],
  "yangpyeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2218.5
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 326.6
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 247.6
    }
  ],
  "gapyeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 570.5
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 333.1
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 140.8
    }
  ],
  "yeoncheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2211.3
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 939.5
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 236.5
    }
  ],
  "chuncheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 866.2
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 422.3
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 375.1
    }
  ],
  "wonju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2309.7
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 603.9
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 481
    }
  ],
  "gangneung": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1766.6
    },
    {
      "cropId": "potato",
      "crop": "감자",
      "areaHa": 732.5
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 555.4
    }
  ],
  "donghae": [
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 108
    },
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 90.7
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 84.8
    }
  ],
  "taebaek": [
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 435.2
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 59.4
    },
    {
      "cropId": "radish",
      "crop": "무",
      "areaHa": 39.4
    }
  ],
  "sokcho": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 284
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 47.2
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 43.3
    }
  ],
  "samcheok": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 438.9
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 308.6
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 201.6
    }
  ],
  "hongcheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1802.2
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 878.3
    },
    {
      "cropId": "potato",
      "crop": "감자",
      "areaHa": 799.2
    }
  ],
  "hoengseong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1533
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 683.6
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 363.3
    }
  ],
  "yeongwol": [
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 689.5
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 555.4
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 348.4
    }
  ],
  "pyeongchang": [
    {
      "cropId": "potato",
      "crop": "감자",
      "areaHa": 1249.4
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 1154.2
    },
    {
      "cropId": "radish",
      "crop": "무",
      "areaHa": 660.3
    }
  ],
  "jeongseon": [
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 583.2
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 455.8
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 383.8
    }
  ],
  "cheorwon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 7904.2
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 356.8
    },
    {
      "cropId": "paprika",
      "crop": "파프리카",
      "areaHa": 182.9
    }
  ],
  "hwacheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 462.1
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 313.9
    },
    {
      "cropId": "ginseng",
      "crop": "인삼",
      "areaHa": 143.6
    }
  ],
  "yanggu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 917.1
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 220.5
    },
    {
      "cropId": "watermelon",
      "crop": "수박",
      "areaHa": 204.7
    }
  ],
  "inje": [
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 429.1
    },
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 375.7
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 269
    }
  ],
  "goseong-gw": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2289.5
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 149.6
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 78.8
    }
  ],
  "yangyang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1285.8
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 169.2
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 126.8
    }
  ],
  "cheongju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 8031.2
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 614.1
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 470.2
    }
  ],
  "chungju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3728.9
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 1040.4
    },
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 949.5
    }
  ],
  "jecheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1085.4
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 740
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 469.3
    }
  ],
  "boeun": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2735.1
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 369.4
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 243.4
    }
  ],
  "okcheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1309.7
    },
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 300.9
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 274.3
    }
  ],
  "yeongdong": [
    {
      "cropId": "grape",
      "crop": "포도",
      "areaHa": 1013.6
    },
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 750.5
    },
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 746.2
    }
  ],
  "jeungpyeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 747.6
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 64.1
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 53.2
    }
  ],
  "jincheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3021.1
    },
    {
      "cropId": "watermelon",
      "crop": "수박",
      "areaHa": 307.7
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 161.6
    }
  ],
  "goesan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1509.6
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 1304.6
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 718
    }
  ],
  "eumseong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2942
    },
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 999.8
    },
    {
      "cropId": "watermelon",
      "crop": "수박",
      "areaHa": 773.8
    }
  ],
  "danyang": [
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 632
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 403.1
    },
    {
      "cropId": "garlic",
      "crop": "마늘",
      "areaHa": 219.5
    }
  ],
  "sejong-si": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3032
    },
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 310.5
    },
    {
      "cropId": "chestnut",
      "crop": "밤",
      "areaHa": 285.1
    }
  ],
  "dong-gu-daejeon": [],
  "jung-gu-daejeon": [],
  "seo-gu-daejeon": [],
  "yuseong": [],
  "daedeok": [],
  "cheonan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 4667.2
    },
    {
      "cropId": "pear",
      "crop": "배",
      "areaHa": 808.9
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 385.2
    }
  ],
  "gongju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 4901.6
    },
    {
      "cropId": "chestnut",
      "crop": "밤",
      "areaHa": 3297.3
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 731.9
    }
  ],
  "boryeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 6450.1
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 267.6
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 227.1
    }
  ],
  "asan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 6744.7
    },
    {
      "cropId": "pear",
      "crop": "배",
      "areaHa": 475.5
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 353.9
    }
  ],
  "seosan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 11445.6
    },
    {
      "cropId": "garlic",
      "crop": "마늘",
      "areaHa": 1270.3
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 573.7
    }
  ],
  "nonsan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 7971.7
    },
    {
      "cropId": "strawberry",
      "crop": "딸기",
      "areaHa": 598.5
    },
    {
      "cropId": "lettuce",
      "crop": "상추",
      "areaHa": 413.3
    }
  ],
  "gyeryong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 202.3
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 27.3
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 10.6
    }
  ],
  "dangjin": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 13447.6
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 1114.5
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 728.2
    }
  ],
  "geumsan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1147.1
    },
    {
      "cropId": "ginseng",
      "crop": "인삼",
      "areaHa": 613.9
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 431.2
    }
  ],
  "buyeo": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 7604.4
    },
    {
      "cropId": "chestnut",
      "crop": "밤",
      "areaHa": 2902.4
    },
    {
      "cropId": "watermelon",
      "crop": "수박",
      "areaHa": 919.9
    }
  ],
  "seocheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 7437.3
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 243.2
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 186
    }
  ],
  "cheongyang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3944
    },
    {
      "cropId": "chestnut",
      "crop": "밤",
      "areaHa": 1301.8
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 524.6
    }
  ],
  "hongseong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 6817.3
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 424.8
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 375.7
    }
  ],
  "yesan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 7590.1
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 702.1
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 531.1
    }
  ],
  "taean": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 5100.6
    },
    {
      "cropId": "garlic",
      "crop": "마늘",
      "areaHa": 945
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 596.9
    }
  ],
  "jeonju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3221.7
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 315.5
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 218.6
    }
  ],
  "gunsan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 9629.5
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 186.1
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 90.5
    }
  ],
  "iksan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 12753.8
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 897.4
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 624.7
    }
  ],
  "jeongeup": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 9439.2
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 1133.9
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 521.6
    }
  ],
  "namwon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 6719.4
    },
    {
      "cropId": "grape",
      "crop": "포도",
      "areaHa": 302
    },
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 202.9
    }
  ],
  "gimje": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 10156
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 4007.4
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 568.7
    }
  ],
  "wanju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2641
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 339.5
    },
    {
      "cropId": "green-onion",
      "crop": "대파",
      "areaHa": 272.5
    }
  ],
  "jinan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1344.3
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 389.9
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 338.7
    }
  ],
  "muju": [
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 638.6
    },
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 626.7
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 154.3
    }
  ],
  "jangsu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1873
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 532.8
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 151.2
    }
  ],
  "imsil": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2802.6
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 271.7
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 251
    }
  ],
  "sunchang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3880.9
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 664.4
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 171.7
    }
  ],
  "gochang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 9100
    },
    {
      "cropId": "watermelon",
      "crop": "수박",
      "areaHa": 820.3
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 767.2
    }
  ],
  "buan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 9112.1
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 2102.1
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 180.2
    }
  ],
  "dong-gu-gwangju": [],
  "seo-gu-gwangju": [],
  "nam-gu-gwangju": [],
  "buk-gu-gwangju": [],
  "gwangsan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2596
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 242.5
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 142.2
    }
  ],
  "mokpo": [],
  "yeosu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1238.8
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 232.5
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 139.6
    }
  ],
  "suncheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3825.2
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 604.1
    },
    {
      "cropId": "maesil",
      "crop": "매실",
      "areaHa": 579
    }
  ],
  "naju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 7616.3
    },
    {
      "cropId": "pear",
      "crop": "배",
      "areaHa": 1148
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 402.8
    }
  ],
  "gwangyang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1193.7
    },
    {
      "cropId": "maesil",
      "crop": "매실",
      "areaHa": 676.9
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 596.1
    }
  ],
  "damyang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3845.4
    },
    {
      "cropId": "strawberry",
      "crop": "딸기",
      "areaHa": 211.3
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 113.6
    }
  ],
  "gokseong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3015.5
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 207.9
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 193.2
    }
  ],
  "gurye": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1625.3
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 421.4
    },
    {
      "cropId": "chestnut",
      "crop": "밤",
      "areaHa": 294.7
    }
  ],
  "goheung": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 7302.3
    },
    {
      "cropId": "garlic",
      "crop": "마늘",
      "areaHa": 606.9
    },
    {
      "cropId": "onion",
      "crop": "양파",
      "areaHa": 442
    }
  ],
  "boseong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 5747.8
    },
    {
      "cropId": "potato",
      "crop": "감자",
      "areaHa": 607.7
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 175.6
    }
  ],
  "hwasun": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3165.7
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 304.3
    },
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 161.4
    }
  ],
  "jangheung": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 6196.6
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 193.4
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 175.5
    }
  ],
  "gangjin": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 6950.6
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 303
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 123
    }
  ],
  "haenam": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 13837.6
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 4444.6
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 1149.4
    }
  ],
  "yeongam": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 9618.5
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 848.9
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 500
    }
  ],
  "muan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 5531.4
    },
    {
      "cropId": "onion",
      "crop": "양파",
      "areaHa": 2137.6
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 746.7
    }
  ],
  "hampyeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 5234.6
    },
    {
      "cropId": "onion",
      "crop": "양파",
      "areaHa": 322.8
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 258
    }
  ],
  "yeonggwang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 7428.7
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 661.6
    },
    {
      "cropId": "green-onion",
      "crop": "대파",
      "areaHa": 288
    }
  ],
  "jangseong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2912.1
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 399.5
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 210.4
    }
  ],
  "wando": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1022.9
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 140.3
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 124.2
    }
  ],
  "jindo": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3868.4
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 1054.9
    },
    {
      "cropId": "green-onion",
      "crop": "대파",
      "areaHa": 1052.4
    }
  ],
  "sinan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 6266.7
    },
    {
      "cropId": "green-onion",
      "crop": "대파",
      "areaHa": 1308.4
    },
    {
      "cropId": "onion",
      "crop": "양파",
      "areaHa": 646.5
    }
  ],
  "jung-gu-busan": [],
  "seo-gu-busan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 21.8
    }
  ],
  "dong-gu-busan": [],
  "yeongdo": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 12.6
    }
  ],
  "busanjin": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 74.1
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 29.1
    },
    {
      "cropId": "maesil",
      "crop": "매실",
      "areaHa": 10.6
    }
  ],
  "dongnae": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 78.3
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 30.7
    },
    {
      "cropId": "maesil",
      "crop": "매실",
      "areaHa": 13.4
    }
  ],
  "nam-gu-busan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 89.7
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 30.4
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 13.8
    }
  ],
  "buk-gu-busan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 188.6
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 65.9
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 25.4
    }
  ],
  "haeundae": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 85.8
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 49.7
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 21.9
    }
  ],
  "saha": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 89
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 25.1
    }
  ],
  "geumjeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 65.2
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 39.5
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 19.4
    }
  ],
  "gangseo-busan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1097
    },
    {
      "cropId": "tomato",
      "crop": "토마토",
      "areaHa": 228.1
    },
    {
      "cropId": "green-onion",
      "crop": "대파",
      "areaHa": 180.6
    }
  ],
  "yeonje": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 46.2
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 18.8
    }
  ],
  "suyeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 37.8
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 13.9
    }
  ],
  "sasang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 86.7
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 34.7
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 13.3
    }
  ],
  "gijang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 279.1
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 53.8
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 52.9
    }
  ],
  "jung-gu-daegu": [],
  "dong-gu-daegu": [],
  "seo-gu-daegu": [],
  "nam-gu-daegu": [],
  "buk-gu-daegu": [],
  "suseong": [],
  "dalseo": [],
  "dalseong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2136.7
    },
    {
      "cropId": "garlic",
      "crop": "마늘",
      "areaHa": 329
    },
    {
      "cropId": "watermelon",
      "crop": "수박",
      "areaHa": 166.7
    }
  ],
  "gunwi": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1608.6
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 286.7
    },
    {
      "cropId": "plum",
      "crop": "자두",
      "areaHa": 269.5
    }
  ],
  "jung-gu-ulsan": [],
  "nam-gu-ulsan": [],
  "dong-gu-ulsan": [],
  "buk-gu-ulsan": [],
  "ulju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2056.8
    },
    {
      "cropId": "pear",
      "crop": "배",
      "areaHa": 263.3
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 125.3
    }
  ],
  "pohang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 5509.8
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 856.9
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 263.3
    }
  ],
  "gyeongju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 8202.2
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 289.6
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 244.7
    }
  ],
  "gimcheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2997.2
    },
    {
      "cropId": "grape",
      "crop": "포도",
      "areaHa": 2174.1
    },
    {
      "cropId": "plum",
      "crop": "자두",
      "areaHa": 832.4
    }
  ],
  "andong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3437.7
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 2055.5
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 1284.3
    }
  ],
  "gumi": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 5965.6
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 282.2
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 229
    }
  ],
  "yeongju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2592.3
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 2212.7
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 527.9
    }
  ],
  "yeongcheon": [
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 1538.8
    },
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1415.1
    },
    {
      "cropId": "grape",
      "crop": "포도",
      "areaHa": 1087.6
    }
  ],
  "sangju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 8540.4
    },
    {
      "cropId": "grape",
      "crop": "포도",
      "areaHa": 1732.9
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 1309.7
    }
  ],
  "mungyeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3367.3
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 1628
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 901.5
    }
  ],
  "gyeongsan": [
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 1685.6
    },
    {
      "cropId": "grape",
      "crop": "포도",
      "areaHa": 743.8
    },
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 648.1
    }
  ],
  "uiseong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 7227.3
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 1426.3
    },
    {
      "cropId": "plum",
      "crop": "자두",
      "areaHa": 926.5
    }
  ],
  "cheongsong": [
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 3005.6
    },
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 544.7
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 320
    }
  ],
  "yeongyang": [
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 1261.7
    },
    {
      "cropId": "napa-cabbage",
      "crop": "배추",
      "areaHa": 485.2
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 407.6
    }
  ],
  "yeongdeok": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1583.3
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 489.6
    },
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 156.4
    }
  ],
  "cheongdo": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1508.1
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 1269.5
    },
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 943.9
    }
  ],
  "goryeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2386.1
    },
    {
      "cropId": "garlic",
      "crop": "마늘",
      "areaHa": 615.4
    },
    {
      "cropId": "onion",
      "crop": "양파",
      "areaHa": 336.9
    }
  ],
  "seongju": [
    {
      "cropId": "melon",
      "crop": "참외",
      "areaHa": 2196.4
    },
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1325.1
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 111.9
    }
  ],
  "chilgok": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1423
    },
    {
      "cropId": "melon",
      "crop": "참외",
      "areaHa": 213.9
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 90.5
    }
  ],
  "yecheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 6983.3
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 604.6
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 592.2
    }
  ],
  "bonghwa": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1440.1
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 1226.3
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 1126.1
    }
  ],
  "uljin": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1532.4
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 214.3
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 73.7
    }
  ],
  "ulleung": [],
  "changwon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3754.2
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 1948.7
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 286.8
    }
  ],
  "jinju": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3448.4
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 917.7
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 662.7
    }
  ],
  "tongyeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 214.6
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 97.2
    },
    {
      "cropId": "spinach",
      "crop": "시금치",
      "areaHa": 88.7
    }
  ],
  "sacheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2451.9
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 272.1
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 167.4
    }
  ],
  "gimhae": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2862.6
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 772.7
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 83
    }
  ],
  "miryang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3494.4
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 668.4
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 617.2
    }
  ],
  "geoje": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 927.7
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 128
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 123.8
    }
  ],
  "yangsan": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 643.5
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 85.6
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 62.5
    }
  ],
  "uiryeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2260.7
    },
    {
      "cropId": "garlic",
      "crop": "마늘",
      "areaHa": 143.8
    },
    {
      "cropId": "onion",
      "crop": "양파",
      "areaHa": 126.4
    }
  ],
  "haman": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3281.5
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 427.9
    },
    {
      "cropId": "watermelon",
      "crop": "수박",
      "areaHa": 310.8
    }
  ],
  "changnyeong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 5087.2
    },
    {
      "cropId": "garlic",
      "crop": "마늘",
      "areaHa": 3068.1
    },
    {
      "cropId": "onion",
      "crop": "양파",
      "areaHa": 362.8
    }
  ],
  "goseong-gn": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 3546.7
    },
    {
      "cropId": "spinach",
      "crop": "시금치",
      "areaHa": 258.7
    },
    {
      "cropId": "corn",
      "crop": "옥수수",
      "areaHa": 164.7
    }
  ],
  "namhae": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1727.5
    },
    {
      "cropId": "spinach",
      "crop": "시금치",
      "areaHa": 1060.8
    },
    {
      "cropId": "garlic",
      "crop": "마늘",
      "areaHa": 264.7
    }
  ],
  "hadong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2998.1
    },
    {
      "cropId": "chestnut",
      "crop": "밤",
      "areaHa": 666.6
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 636.7
    }
  ],
  "sancheong": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2515.4
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 705.5
    },
    {
      "cropId": "strawberry",
      "crop": "딸기",
      "areaHa": 322.9
    }
  ],
  "hamyang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2397.3
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 397
    },
    {
      "cropId": "chestnut",
      "crop": "밤",
      "areaHa": 383
    }
  ],
  "geochang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2918.5
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 1374.6
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 213.8
    }
  ],
  "hapcheon": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 4765.3
    },
    {
      "cropId": "garlic",
      "crop": "마늘",
      "areaHa": 934
    },
    {
      "cropId": "chestnut",
      "crop": "밤",
      "areaHa": 259.4
    }
  ],
  "jeju-si": [
    {
      "cropId": "citrus",
      "crop": "감귤",
      "areaHa": 6765.5
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 1944.7
    },
    {
      "cropId": "carrot",
      "crop": "당근",
      "areaHa": 1354.9
    }
  ],
  "seogwipo": [
    {
      "cropId": "citrus",
      "crop": "감귤",
      "areaHa": 8911
    },
    {
      "cropId": "radish",
      "crop": "무",
      "areaHa": 2480.2
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 585.1
    }
  ]
};

/** GUS.id → 주요 작물 */
export const GU_MAIN_CROPS: Record<string, MainCropEntry[]> = {
  "jangan-gu": [],
  "gwonseon-gu": [],
  "paldal-gu": [],
  "yeongtong-gu": [],
  "sujeong-gu": [],
  "jungwon-gu": [],
  "bundang-gu": [],
  "manan-gu": [],
  "dongan-gu": [],
  "sangnok-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 232.7
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 25.2
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 23.7
    }
  ],
  "danwon-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 318.9
    },
    {
      "cropId": "grape",
      "crop": "포도",
      "areaHa": 135.2
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 31.8
    }
  ],
  "deogyang-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 318
    },
    {
      "cropId": "spinach",
      "crop": "시금치",
      "areaHa": 85.2
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 82.4
    }
  ],
  "ilsandong-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 363.9
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 60.8
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 46
    }
  ],
  "ilsanseo-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 470.8
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 55.4
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 25.3
    }
  ],
  "cheoin-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2426.3
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 226.1
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 150.1
    }
  ],
  "giheung-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 426.7
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 44.8
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 40.7
    }
  ],
  "suji-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 251.4
    },
    {
      "cropId": "sweet-potato",
      "crop": "고구마",
      "areaHa": 34.1
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 29.7
    }
  ],
  "wonmi-gu": [],
  "sosa-gu": [],
  "ojeong-gu": [],
  "sangdang-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1761.3
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 232.9
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 180.1
    }
  ],
  "heungdeok-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2467.2
    },
    {
      "cropId": "zucchini",
      "crop": "호박",
      "areaHa": 160.9
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 106.5
    }
  ],
  "cheongwon-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2574.2
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 161.9
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 127.3
    }
  ],
  "seowon-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1228.5
    },
    {
      "cropId": "perilla-seed",
      "crop": "들깨",
      "areaHa": 117.2
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 91
    }
  ],
  "dongnam-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2454.7
    },
    {
      "cropId": "cucumber",
      "crop": "오이",
      "areaHa": 242
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 207.1
    }
  ],
  "seobuk-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2212.4
    },
    {
      "cropId": "pear",
      "crop": "배",
      "areaHa": 757.6
    },
    {
      "cropId": "grape",
      "crop": "포도",
      "areaHa": 287.4
    }
  ],
  "wansan-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1188.2
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 165
    },
    {
      "cropId": "peach",
      "crop": "복숭아",
      "areaHa": 148.7
    }
  ],
  "deokjin-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 2033.5
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 150.5
    },
    {
      "cropId": "pear",
      "crop": "배",
      "areaHa": 101.9
    }
  ],
  "nam-gu-pohang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1435.8
    },
    {
      "cropId": "spinach",
      "crop": "시금치",
      "areaHa": 128.6
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 114.7
    }
  ],
  "buk-gu-pohang": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 4074
    },
    {
      "cropId": "apple",
      "crop": "사과",
      "areaHa": 814.1
    },
    {
      "cropId": "soybean",
      "crop": "콩",
      "areaHa": 158
    }
  ],
  "uichang-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 1816.6
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 1383.2
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 130.1
    }
  ],
  "seongsan-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 483.3
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 240.5
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 37.6
    }
  ],
  "masanhappo-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 956.8
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 109.2
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 58.2
    }
  ],
  "masanhoewon-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 340.4
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 155.6
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 32.4
    }
  ],
  "jinhae-gu": [
    {
      "cropId": "rice",
      "crop": "쌀",
      "areaHa": 157.1
    },
    {
      "cropId": "persimmon",
      "crop": "감",
      "areaHa": 60.3
    },
    {
      "cropId": "chili-pepper",
      "crop": "고추",
      "areaHa": 28.5
    }
  ]
};
