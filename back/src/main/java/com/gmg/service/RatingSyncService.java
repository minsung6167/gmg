package com.gmg.service;

import com.gmg.dao.PlaceRatingRepository;
import com.gmg.dao.TourSpotRepository;
import com.gmg.domain.PlaceRating;
import com.gmg.domain.TourSpot;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;

/**
 * tour_spots에 있는 장소들의 별점을 크롤링해서 place_rating에 저장.
 * 시연 전 배치용.
 */
@Service
public class RatingSyncService {
    private final TourSpotRepository tourSpotRepository;
    private final PlaceRatingRepository placeRatingRepository;
    private final NaverRatingService naverRatingService;

    public RatingSyncService(
            TourSpotRepository tourSpotRepository,
            PlaceRatingRepository placeRatingRepository,
            NaverRatingService naverRatingService) {
        this.tourSpotRepository = tourSpotRepository;
        this.placeRatingRepository = placeRatingRepository;
        this.naverRatingService = naverRatingService;
    }

    // 한 지역만
    public int syncByRegion(String regionCode) {
        return syncList(tourSpotRepository.findByRegionCode(regionCode));
    }

    // 전체 (매우 오래 걸림)
    public int syncAll() {
        return syncList(tourSpotRepository.findAll());
    }

    private int syncList(List<TourSpot> spots) {
        int saved = 0;
        for (TourSpot spot : spots) {
            try {
                Double rating = naverRatingService.findRating(spot.getTitle(), spot.getAddr());
                if (rating == null) {
                    continue; // 별점 못 구한 건 건너뜀
                }
                saveOrUpdate(spot.getContentId(), rating);
                saved++;
                Thread.sleep(250); // 너무 빠르면 막힐 수 있어서 대기
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                break;
            } catch (Exception e) {
                // 한 건 실패 → 다음 계속
            }
        }
        return saved;
    }

    private void saveOrUpdate(Long contentId, Double rating) {
        Optional<PlaceRating> old = placeRatingRepository.findByContentId(contentId);
        if (old.isPresent()) {
            PlaceRating placeRating = old.get();
            placeRating.setRating(rating); // 2번에서 만든 setter
            placeRatingRepository.save(placeRating);
        } else {
            placeRatingRepository.save(new PlaceRating(contentId, rating));
        }
    }
}