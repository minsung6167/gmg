package com.gmg.controller;

import com.gmg.dto.TopSpotResponse;
import com.gmg.service.TopSpotService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 지역별 평점순 TOP20 조회.
 * GET /api/spots/top20?regionCode=30&sigunguCode=&c
 * ategory=
 */
@RestController
@RequestMapping("/api/spots")
public class TopSpotController {
    private final TopSpotService topSpotService;

    public TopSpotController(TopSpotService topSpotService) {
        this.topSpotService = topSpotService;
    }

    @GetMapping("/top20")
    public ResponseEntity<List<TopSpotResponse>> getTop20(
            @RequestParam String regionCode,
            @RequestParam(required = false) String sigunguCode,
            @RequestParam(required = false) String category) {
        return ResponseEntity.ok(topSpotService.getTop20(regionCode, sigunguCode, category));
    }
}