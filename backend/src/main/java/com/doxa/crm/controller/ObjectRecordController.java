package com.doxa.crm.controller;

import com.doxa.crm.dto.common.PageResponse;
import com.doxa.crm.dto.customobject.ObjectRecordRequest;
import com.doxa.crm.dto.customobject.ObjectRecordResponse;
import com.doxa.crm.security.AuthUser;
import com.doxa.crm.service.ObjectRecordService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class ObjectRecordController {

    private final ObjectRecordService objectRecordService;

    @GetMapping("/api/objects/{objectName}/records")
    public PageResponse<ObjectRecordResponse> list(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable String objectName,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size
    ) {
        return objectRecordService.list(user, objectName, page, size);
    }

    @GetMapping("/api/objects/{objectName}/records/{recordId}")
    public ObjectRecordResponse get(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable String objectName,
            @PathVariable UUID recordId
    ) {
        return objectRecordService.get(user, objectName, recordId);
    }

    @PostMapping("/api/objects/{objectName}/records")
    @ResponseStatus(HttpStatus.CREATED)
    public ObjectRecordResponse create(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable String objectName,
            @Valid @RequestBody ObjectRecordRequest request
    ) {
        return objectRecordService.create(user, objectName, request);
    }

    @PutMapping("/api/objects/{objectName}/records/{recordId}")
    public ObjectRecordResponse update(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable String objectName,
            @PathVariable UUID recordId,
            @Valid @RequestBody ObjectRecordRequest request
    ) {
        return objectRecordService.update(user, objectName, recordId, request);
    }

    @DeleteMapping("/api/objects/{objectName}/records/{recordId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable String objectName,
            @PathVariable UUID recordId
    ) {
        objectRecordService.delete(user, objectName, recordId);
    }
}
