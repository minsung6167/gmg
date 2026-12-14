package com.gmg.service;

import com.gmg.dao.PlaceRatingRepository;
import com.gmg.dao.TourSpotRepository;
import com.gmg.domain.PlaceRating;
import com.gmg.domain.TourSpot;
import com.gmg.dto.TopSpotResponse;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * 지역(·카테고리) 장소 + 별점 조인 → 별점 높은 순 TOP20.
 */
@Service
public class TopSpotService {
    private final TourSpotRepository tourSpotRepository;
    private final PlaceRatingRepository placeRatingRepository;

    public TopSpotService(
            TourSpotRepository tourSpotRepository,
            PlaceRatingRepository placeRatingRepository) {
        this.tourSpotRepository = tourSpotRepository;
        this.placeRatingRepository = placeRatingRepository;
    }

    /**
     * @param regionCode  예: 대전 "30"
     * @param sigunguCode 광역시는 null, 시 단위는 코드
     * @param category    선택. "관광지"/"레저스포츠"/"식당"/"축제". null이면 전체
     */
    public List<TopSpotResponse> getTop20(String regionCode, String sigunguCode, String category) {
        // 1) 그 지역 장소
        List<TourSpot> spots;
        if (sigunguCode == null || sigunguCode.isBlank()) {
            spots = tourSpotRepository.findByRegionCode(regionCode);
        } else {
            spots = tourSpotRepository.findByRegionCodeAndSigunguCode(regionCode, sigunguCode);
        }
        // 2) 탭(카테고리) 있으면 필터
        if (category != null && !category.isBlank()) {
            spots = spots.stream()
                    .filter(s -> category.equals(s.getCategory()))
                    .collect(Collectors.toList());
        }
        if (spots.isEmpty()) {
            return List.of();
        }
        // 3) contentId → rating 맵
        List<Long> ids = spots.stream().map(TourSpot::getContentId).collect(Collectors.toList());
        List<PlaceRating> ratings = placeRatingRepository.findByContentIdIn(ids);
        Map<Long, Double> ratingMap = new HashMap<>();
        for (PlaceRating pr : ratings) {
            ratingMap.put(pr.getContentId(), pr.getRating());
        }
        // 4) 별점 높은 순 → 상위 20
        return spots.stream()
                .sorted(Comparator.comparing(
                        (TourSpot s) -> ratingMap.get(s.getContentId()),
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(20)
                .map(s -> new TopSpotResponse(
                        s.getContentId(),
                        s.getTitle(),
                        s.getAddr(),
                        s.getImage(),
                        s.getMapx(),
                        s.getMapy(),
                        s.getCategory(),
                        ratingMap.get(s.getContentId())))
                .collect(Collectors.toList());
    }
}