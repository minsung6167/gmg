package com.gmg.service;

import com.gmg.domain.Favorite;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

@Service
public class KakaoRouteService {

    @Value("${kakao.rest.key}")
    private String restKey;

    private final RestTemplate restTemplate = new RestTemplate();

    private int getWalkMinutes(double fromX, double fromY, double toX, double toY) {
        String url = "https://dapi.kakao.com/v2/routing/walk"
                + "?start_x=" + fromX + "&start_y=" + fromY
                + "&end_x=" + toX + "&end_y=" + toY;

        HttpHeaders headers = new HttpHeaders();
        headers.set("Authorization", "KakaoAK " + restKey);

        ResponseEntity<Map> response = restTemplate.exchange(url, HttpMethod.GET, new HttpEntity<>(headers), Map.class);

        Map<String, Object> body = response.getBody();
        if (!"OK".equals(body.get("status"))) {
            return -1;
        }
        Map<String, Object> route = (Map<String, Object>) body.get("route");
        Map<String, Object> properties = (Map<String, Object>) route.get("properties");
        int seconds = ((Number) properties.get("totalTime")).intValue();
        return Math.round(seconds / 60f);
    }

    private int getTransitMinutes(double fromX, double fromY, double toX, double toY) {
        Map<String, Object> route = bestTransitRoute(fromX, fromY, toX, toY);
        if (route == null) {
            return -1;
        }
        Map<String, Object> properties = (Map<String, Object>) route.get("properties");
        int seconds = ((Number) properties.get("totalTime")).intValue();
        return Math.round(seconds / 60f);
    }

    private int getCarMinutes(double fromX, double fromY, double toX, double toY) {
        String url = "https://apis-navi.kakaomobility.com/v1/directions"
                + "?origin=" + fromX + "," + fromY
                + "&destination=" + toX + "," + toY
                + "&summary=true";

        HttpHeaders headers = new HttpHeaders();
        headers.set("Authorization", "KakaoAK " + restKey);

        ResponseEntity<Map> response = restTemplate.exchange(url, HttpMethod.GET, new HttpEntity<>(headers), Map.class);

        List<Map<String, Object>> routes = (List<Map<String, Object>>) response.getBody().get("routes");
        Map<String, Object> summary = (Map<String, Object>) routes.get(0).get("summary");
        int seconds = ((Number) summary.get("duration")).intValue();
        return Math.round(seconds / 60f);
    }

    public int getTravelMinutes(double fromX, double fromY, double toX, double toY, boolean hasCar) {
        if (hasCar) {
            return getCarMinutes(fromX, fromY, toX, toY);
        }
        int walk = getWalkMinutes(fromX, fromY, toX, toY);
        int transit = getTransitMinutes(fromX, fromY, toX, toY);
        if (walk == -1) {
            return transit;
        }
        if (transit == -1) {
            return walk;
        }
        return Math.min(walk, transit);
    }

    public int[][] getTravelTable(List<Favorite> places, boolean hasCar) {
        int n = places.size();
        int[][] table = new int[n][n];
        for (int from = 0; from < n; from++) {
            for (int to = 0; to < n; to++) {
                if (from == to) {
                    continue;
                }
                Favorite a = places.get(from);
                Favorite b = places.get(to);
                table[from][to] = getTravelMinutes(a.getMapx(), a.getMapy(), b.getMapx(), b.getMapy(), hasCar);
            }
        }
        return table;
    }

    public static class Travel {
        private final int minutes;
        private final String mode;
        private final String detail;

        public Travel(int minutes, String mode, String detail) {
            this.minutes = minutes;
            this.mode = mode;
            this.detail = detail;
        }

        public int getMinutes() {
            return minutes;
        }

        public String getMode() {
            return mode;
        }

        public String getDetail() {
            return detail;
        }
    }

    public Travel chooseTravel(double fromX, double fromY, double toX, double toY, boolean hasCar) {
        if (hasCar) {
            int minutes = getCarMinutes(fromX, fromY, toX, toY);
            return new Travel(minutes, "CAR", null);
        }
        int walk = getWalkMinutes(fromX, fromY, toX, toY);
        Map<String, Object> transitRoute = bestTransitRoute(fromX, fromY, toX, toY);
        int transit = -1;
        if (transitRoute != null) {
            Map<String, Object> properties = (Map<String, Object>) transitRoute.get("properties");
            transit = Math.round(((Number) properties.get("totalTime")).intValue() / 60f);
        }
        if (walk < 0 && transit < 0) {
            return new Travel(0, null, null);
        }
        if (transit < 0 || (walk >= 0 && walk <= transit)) {
            return new Travel(walk, "WALK", null);
        }
        return new Travel(transit, "TRANSIT", transitDetail(transitRoute));
    }

    private Map<String, Object> bestTransitRoute(double fromX, double fromY, double toX, double toY) {
        String url = "https://dapi.kakao.com/v2/routing/publictraffic"
                + "?start_x=" + fromX + "&start_y=" + fromY
                + "&end_x=" + toX + "&end_y=" + toY;

        HttpHeaders headers = new HttpHeaders();
        headers.set("Authorization", "KakaoAK " + restKey);

        ResponseEntity<Map> response = restTemplate.exchange(url, HttpMethod.GET, new HttpEntity<>(headers), Map.class);
        Map<String, Object> body = response.getBody();
        if (body == null || !"OK".equals(body.get("status"))) {
            return null;
        }
        List<Map<String, Object>> routes = (List<Map<String, Object>>) body.get("routes");
        if (routes == null || routes.isEmpty()) {
            return null;
        }
        Map<String, Object> best = null;
        int bestSeconds = Integer.MAX_VALUE;
        for (int i = 0; i < routes.size(); i++) {
            Map<String, Object> route = routes.get(i);
            Map<String, Object> properties = (Map<String, Object>) route.get("properties");
            int seconds = ((Number) properties.get("totalTime")).intValue();
            if (seconds < bestSeconds) {
                bestSeconds = seconds;
                best = route;
            }
        }
        return best;
    }

    private String transitDetail(Map<String, Object> route) {
        List<Map<String, Object>> steps = (List<Map<String, Object>>) route.get("steps");
        if (steps == null) {
            return "[]";
        }
        StringBuilder json = new StringBuilder();
        json.append('[');
        boolean first = true;
        for (int i = 0; i < steps.size(); i++) {
            Map<String, Object> properties = (Map<String, Object>) steps.get(i).get("properties");
            if (properties == null) {
                continue;
            }
            if (first == false) {
                json.append(',');
            }
            first = false;
            String type = (String) properties.get("type");
            String kind = "WALK";
            if ("BUS".equals(type)) {
                kind = "BUS";
            } else if ("SUBWAY".equals(type)) {
                kind = "SUBWAY";
            }
            int minutes = 0;
            if (properties.get("time") != null) {
                minutes = Math.round(((Number) properties.get("time")).intValue() / 60f);
            }
            String guidance = properties.get("guidance") == null ? "" : String.valueOf(properties.get("guidance"));
            String from = "";
            String to = "";
            List<Map<String, Object>> stops = (List<Map<String, Object>>) properties.get("stops");
            if (stops != null && stops.isEmpty() == false) {
                from = stops.get(0).get("name") == null ? "" : String.valueOf(stops.get(0).get("name"));
                Map<String, Object> lastStop = stops.get(stops.size() - 1);
                to = lastStop.get("name") == null ? "" : String.valueOf(lastStop.get("name"));
            }
            String line = "";
            List<Map<String, Object>> vehicles = (List<Map<String, Object>>) properties.get("vehicles");
            if (vehicles != null) {
                for (int v = 0; v < vehicles.size(); v++) {
                    String name = vehicles.get(v).get("name") == null ? ""
                            : String.valueOf(vehicles.get(v).get("name")).trim();
                    if (name.equals("")) {
                        continue;
                    }
                    if (line.equals("") == false) {
                        line = line + ", ";
                    }
                    line = line + name;
                }
            }
            json.append('{');
            json.append("\"kind\":").append(jsonString(kind));
            json.append(",\"minutes\":").append(minutes);
            json.append(",\"text\":").append(jsonString(guidance));
            json.append(",\"from\":").append(jsonString(from));
            json.append(",\"to\":").append(jsonString(to));
            json.append(",\"line\":").append(jsonString(line));
            json.append(",\"exit\":").append(jsonString(exitName(guidance)));
            json.append('}');
        }
        json.append(']');
        return json.toString();
    }

    private String exitName(String guidance) {
        String compact = guidance.replace(" ", "");
        int at = compact.indexOf("번출구");
        if (at <= 0) {
            return "";
        }
        int start = at;
        while (start > 0 && Character.isDigit(compact.charAt(start - 1))) {
            start = start - 1;
        }
        if (start == at) {
            return "";
        }
        return compact.substring(start, at) + "번출구";
    }

    private String jsonString(String value) {
        if (value == null) {
            return "\"\"";
        }
        return "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
    }
}
