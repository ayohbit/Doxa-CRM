package com.doxa.crm.dto.dashboard;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record DashboardLayoutRequest(
        @NotNull List<@Valid DashboardWidgetConfig> widgets
) {
}
