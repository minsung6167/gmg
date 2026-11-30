package com.gmg.controller;

import com.gmg.service.SpotSyncService;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/*
 * 미리 저장 실행용 API.
 * 평소 화면에서 안 쓰고, 데이터 넣을 때 한 번 호출한다.
 */
@RestController
@RequestMapping("/api/spots")
public class SpotSyncController {
    private final SpotSyncService spotSyncService;

    public SpotSyncController(SpotSyncService spotSyncService) {
        this.spotSyncService = spotSyncService;
    }

    /*
     * 전국 저장: POST http://localhost:8080/api/spots/sync
     * 오래 걸림.
     */
    @PostMapping("/sync")
    public ResponseEntity<?> syncAll() {
        int saved = spotSyncService.syncAll();
        return ResponseEntity.ok(Map.of("saved", saved));
    }

    /**
     * 한 지역만 저장(테스트):
     * POST http://localhost:8080/api/spots/sync-city?regionCode=30
     * 대전 = regionCode 30, sigungu 없음
     */
    @PostMapping("/sync-city")
    public ResponseEntity<?> syncCity(
            @RequestParam String regionCode,
            @RequestParam(required = false) String sigunguCode) {
        int saved = spotSyncService.syncCity(regionCode, sigunguCode);
        return ResponseEntity.ok(Map.of("saved", saved));
    }
}