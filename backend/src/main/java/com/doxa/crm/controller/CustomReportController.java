package com.doxa.crm.controller;

import com.doxa.crm.dto.report.ReportDefinitionRequest;
import com.doxa.crm.dto.report.ReportDefinitionResponse;
import com.doxa.crm.dto.report.ReportPreviewResponse;
import com.doxa.crm.dto.report.ReportSourceResponse;
import com.doxa.crm.security.AuthUser;
import com.doxa.crm.service.CustomReportService;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
public class CustomReportController {

    private final CustomReportService customReportService;

    @GetMapping("/sources")
    public List<ReportSourceResponse> sources(@AuthenticationPrincipal AuthUser user) {
        return customReportService.listSources(user);
    }

    @GetMapping
    public List<ReportDefinitionResponse> list(@AuthenticationPrincipal AuthUser user) {
        return customReportService.list(user);
    }

    @GetMapping("/{reportId}")
    public ReportDefinitionResponse get(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable UUID reportId
    ) {
        return customReportService.get(user, reportId);
    }

    @PostMapping("/preview")
    public ReportPreviewResponse preview(
            @AuthenticationPrincipal AuthUser user,
            @Valid @RequestBody ReportDefinitionRequest request
    ) {
        return customReportService.preview(user, request);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ReportDefinitionResponse create(
            @AuthenticationPrincipal AuthUser user,
            @Valid @RequestBody ReportDefinitionRequest request
    ) {
        return customReportService.create(user, request);
    }

    @PutMapping("/{reportId}")
    public ReportDefinitionResponse update(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable UUID reportId,
            @Valid @RequestBody ReportDefinitionRequest request
    ) {
        return customReportService.update(user, reportId, request);
    }

    @DeleteMapping("/{reportId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable UUID reportId
    ) {
        customReportService.delete(user, reportId);
    }

    @GetMapping("/{reportId}/run")
    public ReportPreviewResponse run(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable UUID reportId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size
    ) {
        return customReportService.run(user, reportId, page, size);
    }
}
