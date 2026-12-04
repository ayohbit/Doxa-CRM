package com.doxa.crm.controller;

import com.doxa.crm.dto.customobject.CustomObjectDetailResponse;
import com.doxa.crm.dto.customobject.CustomObjectRequest;
import com.doxa.crm.dto.customobject.CustomObjectResponse;
import com.doxa.crm.security.AuthUser;
import com.doxa.crm.service.CustomObjectService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class CustomObjectController {

    private final CustomObjectService customObjectService;

    @GetMapping("/api/admin/objects")
    public List<CustomObjectResponse> list(@AuthenticationPrincipal AuthUser user) {
        return customObjectService.listObjects(user);
    }

    @PostMapping("/api/admin/objects")
    @ResponseStatus(HttpStatus.CREATED)
    public CustomObjectResponse create(
            @AuthenticationPrincipal AuthUser user,
            @Valid @RequestBody CustomObjectRequest request
    ) {
        return customObjectService.createObject(user, request);
    }

    @PutMapping("/api/admin/objects/{id}")
    public CustomObjectResponse update(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable UUID id,
            @Valid @RequestBody CustomObjectRequest request
    ) {
        return customObjectService.updateObject(user, id, request);
    }

    @DeleteMapping("/api/admin/objects/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthUser user, @PathVariable UUID id) {
        customObjectService.deleteObject(user, id);
    }

    @GetMapping("/api/objects")
    public List<CustomObjectDetailResponse> listActive(@AuthenticationPrincipal AuthUser user) {
        return customObjectService.listActiveObjects(user);
    }

    @GetMapping("/api/objects/{objectName}")
    public CustomObjectDetailResponse getActive(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable String objectName
    ) {
        return customObjectService.getActiveObject(user, objectName);
    }
}
