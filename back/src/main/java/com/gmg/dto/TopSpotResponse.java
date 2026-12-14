package com.gmg.dto;

/*
 * TOP20 API 응답 1건.
 * 화면에 필요한 필드만 모아서 내려보낸다.
 */
public class TopSpotResponse {
    private Long contentId;
    private String title;
    private String addr;
    private String image;
    private Double mapx;
    private Double mapy;
    private String category;
    private Double rating; // 별점 없으면 null

    public TopSpotResponse(
            Long contentId,
            String title,
            String addr,
            String image,
            Double mapx,
            Double mapy,
            String category,
            Double rating) {
        this.contentId = contentId;
        this.title = title;
        this.addr = addr;
        this.image = image;
        this.mapx = mapx;
        this.mapy = mapy;
        this.category = category;
        this.rating = rating;
    }

    public Long getContentId() {
        return contentId;
    }

    public String getTitle() {
        return title;
    }

    public String getAddr() {
        return addr;
    }

    public String getImage() {
        return image;
    }

    public Double getMapx() {
        return mapx;
    }

    public Double getMapy() {
        return mapy;
    }

    public String getCategory() {
        return category;
    }

    public Double getRating() {
        return rating;
    }
}
