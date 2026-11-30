package com.gmg.service;

import com.gmg.dao.TourSpotRepository;
import com.gmg.data.CityRegions;
import com.gmg.domain.TourSpot;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * TourAPI → tour_spots 미리 저장.
 *
 * 전체 흐름:
 * 모든 시(CityRegions.ALL)
 * → 카테고리 4개(12/28/39/15)
 * → page 1,2,3... 더 이상 없을 때까지
 * → TourSpot으로 변환 후 DB save
 */
@Service
public class SpotSyncService {
    private final TourApiService tourApiService;
    private final TourSpotRepository tourSpotRepository;
    // TourAPI contentTypeId → 우리 화면 탭 이름
    private static final String[][] CATEGORIES = {
            { "12", "관광지" },
            { "28", "레저스포츠" },
            { "39", "식당" },
            { "15", "축제" },
    };

    public SpotSyncService(TourApiService tourApiService, TourSpotRepository tourSpotRepository) {
        this.tourApiService = tourApiService;
        this.tourSpotRepository = tourSpotRepository;
    }

    /** 전국 모든 시 저장. 시간 오래 걸림. */
    public int syncAll() {
        int saved = 0;
        for (String[] city : CityRegions.ALL) {
            saved += syncCity(city[0], city[1]);
        }
        return saved; // 저장 시도한 개수(대략)
    }

    /** 테스트용: 시 하나만 저장. 예: 대전 ("30", null) */
    public int syncCity(String regionCode, String sigunguCode) {
        int saved = 0;
        for (String[] cat : CATEGORIES) {
            String contentTypeId = cat[0];
            String category = cat[1];
            int page = 1;
            while (true) {
                List<Map<String, Object>> items = tourApiService.getSpotsPage(
                        regionCode, sigunguCode, contentTypeId, page);
                if (items.isEmpty()) {
                    break; // 이 카테고리 끝 → 다음 카테고리
                }
                for (Map<String, Object> item : items) {
                    TourSpot spot = toEntity(item, regionCode, sigunguCode, category);
                    if (spot != null) {
                        tourSpotRepository.save(spot); // 같은 contentId면 덮어씀
                        saved++;
                    }
                }
                page++;
            }
        }
        return saved;
    }

    /** TourAPI JSON 한 건 → TourSpot */
    private TourSpot toEntity(Map<String, Object> item, String regionCode, String sigunguCode, String category) {
        Object idObj = item.get("contentid");
        if (idObj == null) {
            return null;
        }
        Long contentId = Long.valueOf(String.valueOf(idObj));
        String title = String.valueOf(item.getOrDefault("title", ""));
        String addr = String.valueOf(item.getOrDefault("addr1", ""));
        String image = String.valueOf(item.getOrDefault("firstimage", ""));
        if ("null".equals(image)) {
            image = "";
        }
        Double mapx = toDouble(item.get("mapx"));
        Double mapy = toDouble(item.get("mapy"));
        return new TourSpot(contentId, title, addr, image, mapx, mapy, regionCode, sigunguCode, category);
    }

    private Double toDouble(Object value) {
        if (value == null || "".equals(value) || "null".equals(String.valueOf(value))) {
            return null;
        }
        return Double.valueOf(String.valueOf(value));
    }
}