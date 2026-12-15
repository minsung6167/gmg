package com.gmg.service;

import com.gmg.dao.FavoriteRepository;
import com.gmg.dao.PlaceRatingRepository;
import com.gmg.dao.PlanRepository;
import com.gmg.domain.Plan;
import com.gmg.domain.Favorite;
import com.gmg.domain.PlaceRating;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class FavoriteService {

    private final FavoriteRepository favoriteRepository;
    private final PlanRepository planRepository;
    private final PlaceRatingRepository placeRatingRepository;

    public FavoriteService(FavoriteRepository favoriteRepository, PlanRepository planRepository,
            PlaceRatingRepository placeRatingRepository) {
        this.favoriteRepository = favoriteRepository;
        this.planRepository = planRepository;
        this.placeRatingRepository = placeRatingRepository;
    }

    public boolean isMyPlan(Long planId, Long userNo) {
        Plan plan = planRepository.findById(planId).orElse(null);
        return plan != null && plan.getUserNo().equals(userNo);
    }

    public List<Favorite> getFavorites(Long planId) {
        List<Favorite> favorites = favoriteRepository.findByPlanId(planId);
        if (favorites.isEmpty()) {
            return favorites;
        }
        List<Long> ids = new ArrayList<>();
        for (int i = 0; i < favorites.size(); i++) {
            ids.add(favorites.get(i).getPlaceId());
        }
        List<PlaceRating> ratings = placeRatingRepository.findByContentIdIn(ids);
        Map<Long, Double> ratingMap = new HashMap<>();
        for (int i = 0; i < ratings.size(); i++) {
            ratingMap.put(ratings.get(i).getContentId(), ratings.get(i).getRating());
        }
        for (int i = 0; i < favorites.size(); i++) {
            Double crawled = ratingMap.get(favorites.get(i).getPlaceId());
            if (crawled != null) {
                favorites.get(i).setRating(crawled);
            }
        }
        return favorites;
    }

    public Favorite addFavorite(Long planId, Long placeId, String placeName, String placeImage, Double rating,
            Double mapx, Double mapy) {
        Favorite existing = favoriteRepository.findByPlanIdAndPlaceId(planId, placeId).orElse(null);
        if (existing != null) {
            return existing;
        }
        if (rating == null) {
            PlaceRating placeRating = placeRatingRepository.findByContentId(placeId).orElse(null);
            if (placeRating != null) {
                rating = placeRating.getRating();
            }
        }
        Favorite favorite = new Favorite(planId, placeId, placeName, placeImage, rating, mapx, mapy);
        return favoriteRepository.save(favorite);
    }

    public void removeFavorite(Long planId, Long placeId) {
        Favorite favorite = favoriteRepository.findByPlanIdAndPlaceId(planId, placeId).orElse(null);
        if (favorite != null) {
            favoriteRepository.delete(favorite);
        }
    }
}