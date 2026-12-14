package com.gmg.service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

@Service
public class TourDetailService {
    private static final String BASE_URL = "https://apis.data.go.kr/B551011/KorService2";
    @Value("${tour.api.key}")
    private String serviceKey;
    private final RestTemplate restTemplate = new RestTemplate();

    private Map<String, Object> getFirstItem(String url) {
        Map<String, Object> body = restTemplate.getForObject(url,
                Map.class);
        Map<String, Object> response = (Map<String, Object>) body.get("response");
        Map<String, Object> responseBody = (Map<String, Object>) response.get("body");
        Object itemsObj = responseBody.get("items");
        if (itemsObj == null || "".equals(itemsObj)) {
            return null;
        }
        Map<String, Object> items = (Map<String, Object>) itemsObj;
        Object item = items.get("item");
        if (item == null) {
            return null;
        }
        // 1개면 Map, 여러 개면 List
        if (item instanceof List) {
            return ((List<Map<String, Object>>) item).get(0);
        }
        return (Map<String, Object>) item;
    }

    public Map<String, String> getPlaceInfo(Long contentId) {
        String commonUrl = BASE_URL + "/detailCommon2"
                + "?serviceKey=" + serviceKey
                + "&MobileOS=ETC&MobileApp=GMG&_type=json"
                + "&contentId=" + contentId;
        Map<String, Object> common = getFirstItem(commonUrl);
        String contentTypeId = (String) common.get("contenttypeid");
        String overview = (String) common.get("overview");
        String introUrl = BASE_URL + "/detailIntro2"
                + "?serviceKey=" + serviceKey
                + "&MobileOS=ETC&MobileApp=GMG&_type=json"
                + "&contentId=" + contentId
                + "&contentTypeId=" + contentTypeId;
        Map<String, Object> intro = getFirstItem(introUrl);
        String hours = "";
        String closedDays = "";
        for (String key : intro.keySet()) {
            String value = (String) intro.get(key);
            if (key.contains("usetime") || key.contains("opentime") || key.contains("playtime")) {
                hours = hours + value + " ";
            }
            if (key.contains("restdate")) {
                closedDays = closedDays + value + " ";
            }
        }
        Map<String, String> info = new HashMap<>();
        info.put("overview", overview);
        info.put("hours", hours.trim());
        info.put("closedDays", closedDays.trim());
        return info;
    }
}