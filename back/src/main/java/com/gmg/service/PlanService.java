package com.gmg.service;

import com.gmg.dao.PlanItemRepository;
import com.gmg.dao.PlanRepository;
import com.gmg.domain.Favorite;
import com.gmg.domain.Plan;
import com.gmg.domain.PlanItem;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class PlanService {

    private final PlanRepository planRepository;
    private final FavoriteService favoriteService;
    private final ClusteringService clusteringService;
    private final GeminiService geminiService;

    private final PlanItemRepository planItemRepository;

    private final KakaoRouteService kakaoRouteService;

    public PlanService(PlanRepository planRepository, FavoriteService favoriteService,
            ClusteringService clusteringService, GeminiService geminiService,
            PlanItemRepository planItemRepository, KakaoRouteService kakaoRouteService) {
        this.planRepository = planRepository;
        this.favoriteService = favoriteService;
        this.clusteringService = clusteringService;
        this.geminiService = geminiService;
        this.planItemRepository = planItemRepository;
        this.kakaoRouteService = kakaoRouteService;
    }

    public List<Plan> getMyPlans(Long userNo) {
        return planRepository.findByUserNoOrderByIdDesc(userNo);
    }

    public Plan createPlan(Long userNo, String regionName, String regionImage, String regionCode, String sigunguCode,
            int headcount, LocalDate startDate, LocalDate endDate,
            String companionType, String theme, boolean hasCar) {
        Plan plan = new Plan(userNo, regionName, regionImage, regionCode, sigunguCode,
                headcount, startDate, endDate, companionType, theme, hasCar);
        return planRepository.save(plan);
    }

    public Plan getMyPlan(Long planId, Long userNo) {
        Plan plan = planRepository.findById(planId).orElse(null);
        if (plan == null || !plan.getUserNo().equals(userNo)) {
            return null;
        }
        return plan;
    }

    public Map makeAiPlan(Long planId) {
        Plan plan = planRepository.findById(planId).orElse(null);
        List<Favorite> places = favoriteService.getFavorites(planId);

        int dayCount = 0;
        LocalDate day = plan.getStartDate();
        while (day.isAfter(plan.getEndDate()) == false) {
            dayCount = dayCount + 1;
            day = day.plusDays(1);
        }

        List<List<Favorite>> groups = clusteringService.cluster(places, dayCount);
        Map schedule = geminiService.makeSchedule(plan.getStartDate(), plan.getEndDate(), groups, plan.isHasCar());
        List<PlanItem> oldItems = planItemRepository.findByPlanIdOrderByDayNumberAscOrderInDayAsc(planId);
        for (int i = 0; i < oldItems.size(); i++) {
            planItemRepository.delete(oldItems.get(i));
        }
        List days = (List) schedule.get("days");

        for (int d = 0; d < days.size(); d++) {
            Map dayMap = (Map) days.get(d);
            int dayNumber = ((Number) dayMap.get("dayNumber")).intValue();
            int groupIndex = ((Number) dayMap.get("groupIndex")).intValue();
            List items = (List) dayMap.get("items");

            List<Favorite> group = groups.get(groupIndex);
            LocalTime clock = LocalTime.of(10, 0);
            int dayMinutes = 10 * 60;

            for (int i = 0; i < items.size(); i++) {
                Map item = (Map) items.get(i);
                String type = (String) item.get("type");
                int stayMinutes = ((Number) item.get("stayMinutes")).intValue();
                String reason = (String) item.get("reason");
                String warning = (String) item.get("warning");

                Long placeId = null;
                String placeName = null;
                Double mapx = null;
                Double mapy = null;
                if (type.equals("PLACE")) {
                    placeId = ((Number) item.get("placeId")).longValue();
                    for (Favorite place : places) {
                        if (place.getPlaceId().equals(placeId)) {
                            placeName = place.getPlaceName();
                            mapx = place.getMapx();
                            mapy = place.getMapy();
                        }
                    }
                }

                Integer travelMinutes = null;
                String travelMode = null;
                String travelDetail = null;
                if (type.equals("PLACE") && mapx != null && mapy != null) {
                    for (int n = i + 1; n < items.size(); n++) {
                        Map nextItem = (Map) items.get(n);
                        if ("PLACE".equals(nextItem.get("type")) == false) {
                            continue;
                        }
                        Long toId = ((Number) nextItem.get("placeId")).longValue();
                        if (placeId != null && placeId.equals(toId)) {
                            break;
                        }
                        Double toX = null;
                        Double toY = null;
                        for (Favorite place : places) {
                            if (place.getPlaceId().equals(toId)) {
                                toX = place.getMapx();
                                toY = place.getMapy();
                            }
                        }
                        if (toX != null && toY != null) {
                            KakaoRouteService.Travel travel = kakaoRouteService.chooseTravel(
                                    mapx, mapy, toX, toY, plan.isHasCar());
                            if (travel.getMode() != null) {
                                travelMinutes = travel.getMinutes();
                                travelMode = travel.getMode();
                                travelDetail = travel.getDetail();
                            }
                        }
                        break;
                    }
                }

                String startTime = clock.toString();
                if (dayMinutes + stayMinutes >= 24 * 60) {
                    if (warning == null || warning.equals("")) {
                        warning = "자정을 넘깁니다";
                    }
                }
                PlanItem planItem = new PlanItem(
                        planId, dayNumber, i, type,
                        placeId, placeName, mapx, mapy,
                        startTime, stayMinutes, travelMinutes, reason, warning);
                planItem.setTravelMode(travelMode);
                planItem.setTravelDetail(travelDetail);

                planItemRepository.save(planItem);

                clock = clock.plusMinutes(stayMinutes);
                if (travelMinutes != null) {
                    clock = clock.plusMinutes(travelMinutes);
                }
                dayMinutes = dayMinutes + stayMinutes;
                if (travelMinutes != null) {
                    dayMinutes = dayMinutes + travelMinutes;
                }
            }
        }

        return schedule;
    }

    public List<PlanItem> getPlanItems(Long planId) {
        return planItemRepository.findByPlanIdOrderByDayNumberAscOrderInDayAsc(planId);
    }

    public List<PlanItem> updateStay(Long planId, Long itemId, int stayMinutes) {
        List<PlanItem> items = planItemRepository.findByPlanIdOrderByDayNumberAscOrderInDayAsc(planId);
        int dayNumber = 0;
        for (PlanItem item : items) {
            if (item.getId().equals(itemId)) {
                item.setStayMinutes(stayMinutes);
                dayNumber = item.getDayNumber();
            }
        }

        LocalTime clock = null;
        int dayMinutes = 0;
        for (PlanItem item : items) {
            if (item.getDayNumber() != dayNumber) {
                continue;
            }
            if (clock == null) {
                clock = LocalTime.parse(item.getStartTime());
                dayMinutes = clock.getHour() * 60 + clock.getMinute();
            }
            item.setStartTime(clock.toString());
            if (dayMinutes + item.getStayMinutes() >= 24 * 60) {
                if (item.getWarning() == null || item.getWarning().equals("")) {
                    item.setWarning("자정을 넘깁니다");
                }
            }
            clock = clock.plusMinutes(item.getStayMinutes());
            if (item.getTravelMinutes() != null) {
                clock = clock.plusMinutes(item.getTravelMinutes());
            }
            dayMinutes = dayMinutes + item.getStayMinutes();
            if (item.getTravelMinutes() != null) {
                dayMinutes = dayMinutes + item.getTravelMinutes();
            }
            planItemRepository.save(item);
        }
        return planItemRepository.findByPlanIdOrderByDayNumberAscOrderInDayAsc(planId);
    }

    public List<PlanItem> updateDayStart(Long planId, int dayNumber, String startTime) {
        List<PlanItem> items = planItemRepository.findByPlanIdOrderByDayNumberAscOrderInDayAsc(planId);
        LocalTime clock = LocalTime.parse(startTime);
        int dayMinutes = clock.getHour() * 60 + clock.getMinute();
        for (PlanItem item : items) {
            if (item.getDayNumber() != dayNumber) {
                continue;
            }
            item.setStartTime(clock.toString());
            if (dayMinutes + item.getStayMinutes() >= 24 * 60) {
                if (item.getWarning() == null || item.getWarning().equals("")) {
                    item.setWarning("자정을 넘깁니다");
                }
            } else {
                if (item.getWarning() != null && item.getWarning().equals("자정을 넘깁니다")) {
                    item.setWarning(null);
                }
            }
            clock = clock.plusMinutes(item.getStayMinutes());
            if (item.getTravelMinutes() != null) {
                clock = clock.plusMinutes(item.getTravelMinutes());
            }
            dayMinutes = dayMinutes + item.getStayMinutes();
            if (item.getTravelMinutes() != null) {
                dayMinutes = dayMinutes + item.getTravelMinutes();
            }
            planItemRepository.save(item);
        }
        return planItemRepository.findByPlanIdOrderByDayNumberAscOrderInDayAsc(planId);
    }

    public List<PlanItem> swapDays(Long planId, int dayNumber, int otherDay) {
        List<PlanItem> items = planItemRepository.findByPlanIdOrderByDayNumberAscOrderInDayAsc(planId);
        for (PlanItem item : items) {
            if (item.getDayNumber() == dayNumber) {
                item.setDayNumber(0);
            }
        }
        for (PlanItem item : items) {
            if (item.getDayNumber() == otherDay) {
                item.setDayNumber(dayNumber);
                planItemRepository.save(item);
            }
        }
        for (PlanItem item : items) {
            if (item.getDayNumber() == 0) {
                item.setDayNumber(otherDay);
                planItemRepository.save(item);
            }
        }
        return planItemRepository.findByPlanIdOrderByDayNumberAscOrderInDayAsc(planId);
    }

    public List<PlanItem> reorderDay(Long planId, int dayNumber, List<Long> itemIds) {
        Plan plan = planRepository.findById(planId).orElse(null);
        if (plan == null || itemIds == null) {
            return null;
        }
        List<PlanItem> items = planItemRepository.findByPlanIdOrderByDayNumberAscOrderInDayAsc(planId);
        List<PlanItem> dayItems = new ArrayList<>();
        for (int i = 0; i < items.size(); i++) {
            if (items.get(i).getDayNumber() == dayNumber) {
                dayItems.add(items.get(i));
            }
        }
        if (dayItems.isEmpty() || dayItems.size() != itemIds.size()) {
            return null;
        }
        String startTime = dayItems.get(0).getStartTime();
        if (startTime == null || startTime.equals("")) {
            return null;
        }
        List<PlanItem> ordered = new ArrayList<>();
        for (int i = 0; i < itemIds.size(); i++) {
            PlanItem found = null;
            for (int j = 0; j < dayItems.size(); j++) {
                if (dayItems.get(j).getId().equals(itemIds.get(i))) {
                    found = dayItems.get(j);
                }
            }
            if (found == null) {
                return null;
            }
            ordered.add(found);
        }
        for (int i = 0; i < ordered.size(); i++) {
            for (int j = i + 1; j < ordered.size(); j++) {
                if (ordered.get(i).getId().equals(ordered.get(j).getId())) {
                    return null;
                }
            }
        }
        Map<String, KakaoRouteService.Travel> knownTravel = new HashMap<>();
        for (int i = 0; i < dayItems.size(); i++) {
            PlanItem item = dayItems.get(i);
            if ("PLACE".equals(item.getItemType()) == false || item.getPlaceId() == null
                    || item.getTravelMode() == null || item.getTravelMinutes() == null) {
                continue;
            }
            Long toId = null;
            for (int n = i + 1; n < dayItems.size(); n++) {
                if ("PLACE".equals(dayItems.get(n).getItemType())) {
                    toId = dayItems.get(n).getPlaceId();
                    break;
                }
            }
            if (toId != null && item.getPlaceId().equals(toId) == false) {
                knownTravel.put(item.getPlaceId() + ":" + toId,
                        new KakaoRouteService.Travel(item.getTravelMinutes(), item.getTravelMode(),
                                item.getTravelDetail()));
            }
        }

        LocalTime clock = LocalTime.parse(startTime);
        int dayMinutes = clock.getHour() * 60 + clock.getMinute();
        for (int i = 0; i < ordered.size(); i++) {
            PlanItem item = ordered.get(i);
            item.setOrderInDay(i);
            item.setStartTime(clock.toString());

            Integer travelMinutes = null;
            String travelMode = null;
            String travelDetail = null;
            if ("PLACE".equals(item.getItemType()) && item.getMapx() != null && item.getMapy() != null
                    && item.getPlaceId() != null) {
                PlanItem nextPlace = null;
                for (int n = i + 1; n < ordered.size(); n++) {
                    if ("PLACE".equals(ordered.get(n).getItemType())) {
                        nextPlace = ordered.get(n);
                        break;
                    }
                }
                if (nextPlace != null && nextPlace.getMapx() != null && nextPlace.getMapy() != null
                        && nextPlace.getPlaceId() != null
                        && item.getPlaceId().equals(nextPlace.getPlaceId()) == false) {
                    String key = item.getPlaceId() + ":" + nextPlace.getPlaceId();
                    KakaoRouteService.Travel travel = knownTravel.get(key);
                    if (travel == null) {
                        travel = kakaoRouteService.chooseTravel(
                                item.getMapx(), item.getMapy(), nextPlace.getMapx(), nextPlace.getMapy(),
                                plan.isHasCar());
                        knownTravel.put(key, travel);
                    }
                    if (travel.getMode() != null) {
                        travelMinutes = travel.getMinutes();
                        travelMode = travel.getMode();
                        travelDetail = travel.getDetail();
                    }
                }
            }
            item.setTravelMode(travelMode);
            item.setTravelDetail(travelDetail);
            item.setTravelMinutes(travelMinutes);
            if (dayMinutes + item.getStayMinutes() >= 24 * 60) {
                if (item.getWarning() == null || item.getWarning().equals("")) {
                    item.setWarning("자정을 넘깁니다");
                }
            } else if (item.getWarning() != null && item.getWarning().equals("자정을 넘깁니다")) {
                item.setWarning(null);
            }
            clock = clock.plusMinutes(item.getStayMinutes());
            if (travelMinutes != null) {
                clock = clock.plusMinutes(travelMinutes);
            }
            dayMinutes = dayMinutes + item.getStayMinutes();
            if (travelMinutes != null) {
                dayMinutes = dayMinutes + travelMinutes;
            }
        }
        for (int i = 0; i < ordered.size(); i++) {
            planItemRepository.save(ordered.get(i));
        }
        return planItemRepository.findByPlanIdOrderByDayNumberAscOrderInDayAsc(planId);
    }

}
