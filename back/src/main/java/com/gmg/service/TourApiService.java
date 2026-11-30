package com.gmg.service;

import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

@Service
public class TourApiService {

    @Value("${tour.api.key}")
    private String serviceKey;

    private final RestTemplate restTemplate = new RestTemplate();

    public String getSpotsByRegion(String lDongRegnCd, String lDongSignguCd) {
        UriComponentsBuilder builder = UriComponentsBuilder
                .fromUriString("https://apis.data.go.kr/B551011/KorService2/areaBasedList2")
                .queryParam("serviceKey", serviceKey)
                .queryParam("lDongRegnCd", lDongRegnCd)
                .queryParam("numOfRows", 20)
                .queryParam("arrange", "O")
                .queryParam("MobileOS", "ETC")
                .queryParam("MobileApp", "GMG")
                .queryParam("_type", "json");

        if (lDongSignguCd != null && !lDongSignguCd.isBlank()) {
            builder.queryParam("lDongSignguCd", lDongSignguCd);
        }

        try {
            return restTemplate.getForObject(builder.build(false).toUriString(), String.class);
        } catch (RestClientException e) {
            throw new TourApiException("TourAPI 호출 실패", e);
        }
    }

    /*
     * 한 지역 + 한 콘텐츠타입 + 한 페이지 장소 목록을 List로 가져온다.
     * 미리 저장 전용
     *
     * contentTypeId:
     * 12 = 관광지
     * 28 = 레저스포츠
     * 39 = 음식점(식당)
     * 15 = 축제
     */
    public List<Map<String, Object>> getSpotsPage(
            String lDongRegnCd, String lDongSignguCd, String contentTypeId, int pageNo) {
        UriComponentsBuilder builder = UriComponentsBuilder
                .fromUriString("https://apis.data.go.kr/B551011/KorService2/areaBasedList2")
                .queryParam("serviceKey", serviceKey)
                .queryParam("lDongRegnCd", lDongRegnCd)
                .queryParam("contentTypeId", contentTypeId)
                .queryParam("numOfRows", 100) // 한 번에 많이
                .queryParam("pageNo", pageNo) // 1, 2, 3... 페이지
                .queryParam("MobileOS", "ETC")
                .queryParam("MobileApp", "GMG")
                .queryParam("_type", "json");
        if (lDongSignguCd != null && !lDongSignguCd.isBlank()) {
            builder.queryParam("lDongSignguCd", lDongSignguCd);
        }
        try {
            Map body = restTemplate.getForObject(builder.build(
                    false).toUriString(), Map.class);
            if (body == null) {
                return List.of();
            }
            Map response = (Map) body.get("response");
            Map responseBody = (Map) response.get("body");
            Object itemsObj = responseBody.get("items");
            if (itemsObj == null || "".equals(itemsObj)) {
                return List.of(); // 더 이상 없음
            }
            Map items = (Map) itemsObj;
            Object item = items.get("item");
            if (item == null) {
                return List.of();
            }
            // item이 1개면 Map, 여러 개면 List 로 온다
            if (item instanceof List) {
                return (List<Map<String, Object>>) item;
            }
            return List.of((Map<String, Object>) item);
        } catch (RestClientException e) {
            throw new TourApiException("TourAPI 호출 실패", e);
        }
    }
}
