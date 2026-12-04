package com.doxa.crm.controller;

import com.doxa.crm.dto.dashboard.DailySeriesPoint;
import com.doxa.crm.dto.dashboard.DashboardLayoutRequest;
import com.doxa.crm.dto.dashboard.DashboardLayoutResponse;
import com.doxa.crm.dto.dashboard.DashboardFilter;
import com.doxa.crm.dto.dashboard.DashboardKpisResponse;
import com.doxa.crm.dto.dashboard.FunnelStepResponse;
import com.doxa.crm.dto.dashboard.DashboardWidgetCreateRequest;
import com.doxa.crm.dto.user.TeamUserResponse;
import com.doxa.crm.repository.OpportunityRepository;
import com.doxa.crm.security.AuthUser;
import com.doxa.crm.security.RolePolicy;
import com.doxa.crm.service.DashboardLayoutService;
import com.doxa.crm.service.DashboardService;
import jakarta.validation.Valid;
import com.doxa.crm.service.TeamService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.HttpStatus;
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
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;
    private final DashboardLayoutService dashboardLayoutService;
    private final TeamService teamService;
    private final OpportunityRepository opportunityRepository;

    @GetMapping("/layout")
    public DashboardLayoutResponse getLayout(@AuthenticationPrincipal AuthUser user) {
        return dashboardLayoutService.getLayout(user);
    }

    @PutMapping("/layout")
    public DashboardLayoutResponse saveLayout(
            @AuthenticationPrincipal AuthUser user,
            @Valid @RequestBody DashboardLayoutRequest request
    ) {
        return dashboardLayoutService.saveLayout(user, request.widgets());
    }

    @PostMapping("/widgets")
    @ResponseStatus(HttpStatus.CREATED)
    public DashboardLayoutResponse addWidget(
            @AuthenticationPrincipal AuthUser user,
            @Valid @RequestBody DashboardWidgetCreateRequest request
    ) {
        return dashboardLayoutService.addWidget(user, request);
    }

    @DeleteMapping("/widgets/{widgetId}")
    public DashboardLayoutResponse deleteWidget(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable String widgetId
    ) {
        return dashboardLayoutService.deleteWidget(user, widgetId);
    }

    @GetMapping("/kpis")
    public DashboardKpisResponse getKpis(
            @AuthenticationPrincipal AuthUser user,
            @RequestParam(defaultValue = "30") int periodDays,
            @RequestParam(required = false) UUID assignedUserId,
            @RequestParam(required = false) String adSet
    ) {
        DashboardFilter filter = dashboardService.resolveFilter(user, periodDays, assignedUserId, adSet);
        return dashboardService.getKpis(user, filter);
    }

    @GetMapping("/daily-series")
    public List<DailySeriesPoint> getDailySeries(
            @AuthenticationPrincipal AuthUser user,
            @RequestParam(defaultValue = "30") int periodDays,
            @RequestParam(required = false) UUID assignedUserId,
            @RequestParam(required = false) String adSet
    ) {
        DashboardFilter filter = dashboardService.resolveFilter(user, periodDays, assignedUserId, adSet);
        return dashboardService.getDailySeries(user, filter);
    }

    @GetMapping("/funnel")
    public List<FunnelStepResponse> getFunnel(
            @AuthenticationPrincipal AuthUser user,
            @RequestParam(defaultValue = "30") int periodDays,
            @RequestParam(required = false) UUID assignedUserId,
            @RequestParam(required = false) String adSet
    ) {
        DashboardFilter filter = dashboardService.resolveFilter(user, periodDays, assignedUserId, adSet);
        return dashboardService.getFunnel(user, filter);
    }

    @GetMapping("/ad-sets")
    public List<String> getAdSets(@AuthenticationPrincipal AuthUser user) {
        return opportunityRepository.findDistinctAdSets(user.getLicenseId());
    }

    @GetMapping("/team")
    public List<TeamUserResponse> getTeam(@AuthenticationPrincipal AuthUser user) {
        RolePolicy.requireAdmin(user);
        return teamService.listTeam(user);
    }
}
