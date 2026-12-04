package com.doxa.crm.controller;

import com.doxa.crm.dto.customobject.CustomFieldRequest;
import com.doxa.crm.dto.customobject.CustomFieldResponse;
import com.doxa.crm.dto.customobject.ReorderFieldsRequest;
import com.doxa.crm.security.AuthUser;
import com.doxa.crm.service.CustomObjectService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/fields")
@RequiredArgsConstructor
public class CustomFieldController {

    private final CustomObjectService customObjectService;

    @GetMapping
    public List<CustomFieldResponse> list(
            @AuthenticationPrincipal AuthUser user,
            @RequestParam UUID objectId
    ) {
        return customObjectService.listFields(user, objectId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CustomFieldResponse create(
            @AuthenticationPrincipal AuthUser user,
            @Valid @RequestBody CustomFieldRequest request
    ) {
        return customObjectService.createField(user, request);
    }

    @PutMapping("/{id}")
    public CustomFieldResponse update(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable UUID id,
            @Valid @RequestBody CustomFieldRequest request
    ) {
        return customObjectService.updateField(user, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthUser user, @PathVariable UUID id) {
        customObjectService.deleteField(user, id);
    }

    @PatchMapping("/reorder")
    public List<CustomFieldResponse> reorder(
            @AuthenticationPrincipal AuthUser user,
            @Valid @RequestBody ReorderFieldsRequest request
    ) {
        return customObjectService.reorderFields(user, request);
    }
}
