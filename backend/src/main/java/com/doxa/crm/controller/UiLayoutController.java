package com.doxa.crm.controller;

import com.doxa.crm.dto.customobject.UiLayoutRequest;
import com.doxa.crm.dto.customobject.UiLayoutResponse;
import com.doxa.crm.security.AuthUser;
import com.doxa.crm.service.CustomObjectService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class UiLayoutController {

    private final CustomObjectService customObjectService;

    @GetMapping("/api/admin/layouts/{pageKey}")
    public UiLayoutResponse get(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable String pageKey
    ) {
        return customObjectService.getLayout(user, pageKey);
    }

    @PutMapping("/api/admin/layouts/{pageKey}")
    public UiLayoutResponse put(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable String pageKey,
            @Valid @RequestBody UiLayoutRequest request
    ) {
        return customObjectService.saveLayout(user, pageKey, request.layoutJson());
    }
}
