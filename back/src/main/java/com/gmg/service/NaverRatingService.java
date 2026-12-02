package com.gmg.service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.springframework.stereotype.Service;

/**
 * 네이버 검색 → (없으면) 장소 상세 페이지까지 가서 별점 추출.
 * 시연 전 배치용. 시연 중에는 호출하지 않는다.
 */
@Service
public class NaverRatingService {
    // 1) 검색 결과 JSON에 바로 있는 경우
    private static final Pattern SEARCH_SCORE = Pattern.compile("\"visitorReviewScore\"\\s*:\\s*\"([0-9]+\\.[0-9]+)\"");
    // 2) 검색 HTML에서 장소 ID 찾기
    private static final Pattern PLACE_ID = Pattern.compile("entry/place/([0-9]+)");
    // 3) 장소 상세 페이지의 별점 (예: 별점</span><span>4.14)
    private static final Pattern PLACE_SCORE = Pattern.compile("별점</span><span>([0-9]+\\.[0-9]+)");

    public Double findRating(String title, String addr) {
        try {
            String query = title;
            if (addr != null && !addr.isBlank()) {
                // 주소 앞부분(시/구)만 붙여 동명 장소 구분
                String shortAddr = addr.length() > 8 ? addr.substring(0, 8) : addr;
                query = title + " " + shortAddr;
            }
            String encoded = URLEncoder.encode(query, StandardCharsets.UTF_8);
            String searchUrl = "https://search.naver.com/search.naver?query=" + encoded;
            Document searchDoc = Jsoup.connect(searchUrl)
                    .userAgent(
                            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
                    .header("Accept-Language", "ko-KR,ko;q=0.9")
                    .timeout(10000)
                    .get();
            String searchHtml = searchDoc.html();
            // A. 검색 결과에 별점 있으면 바로 사용
            Matcher scoreMatcher = SEARCH_SCORE.matcher(searchHtml);
            if (scoreMatcher.find()) {
                return Double.parseDouble(scoreMatcher.group(1));
            }
            // B. 없으면 장소 ID → 상세 페이지에서 별점
            Matcher idMatcher = PLACE_ID.matcher(searchHtml);
            if (!idMatcher.find()) {
                return null;
            }
            String placeId = idMatcher.group(1);
            String placeUrl = "https://pcmap.place.naver.com/place/" + placeId + "/home";
            Document placeDoc = Jsoup.connect(placeUrl)
                    .userAgent(
                            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
                    .header("Accept-Language", "ko-KR,ko;q=0.9")
                    .referrer("https://search.naver.com/")
                    .timeout(10000)
                    .get();
            Matcher placeScore = PLACE_SCORE.matcher(placeDoc.html());
            if (placeScore.find()) {
                double rating = Double.parseDouble(placeScore.group(1));
                if (rating >= 0 && rating <= 5) {
                    return rating;
                }
            }
            return null;
        } catch (Exception e) {
            return null;
        }
    }
}