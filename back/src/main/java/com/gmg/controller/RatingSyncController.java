package com.gmg.controller;

import com.gmg.service.RatingSyncService;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// 별점 미리 저장 실행용. 시연 중에는 쓰지 않는다.
@RestController
@RequestMapping("/api/ratings")
public class RatingSyncController {
    private final RatingSyncService ratingSyncService;

    public RatingSyncController(RatingSyncService ratingSyncService) {
        this.ratingSyncService = ratingSyncService;
    }

    /** 테스트: POST /api/ratings/sync-city?regionCode=30 */
    @PostMapping("/sync-city")
    public ResponseEntity<?> syncCity(@RequestParam String regionCode) {
        int saved = ratingSyncService.syncByRegion(regionCode);
        return ResponseEntity.ok(Map.of("saved", saved));
    }

    /** 전체: POST /api/ratings/sync */
    @PostMapping("/sync")
    public ResponseEntity<?> syncAll() {
        int saved = ratingSyncService.syncAll();
        return ResponseEntity.ok(Map.of("saved", saved));
    }
}
