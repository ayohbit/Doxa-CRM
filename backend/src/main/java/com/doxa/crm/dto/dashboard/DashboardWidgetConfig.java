package com.doxa.crm.dto.dashboard;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

public record DashboardWidgetConfig(
        @NotBlank String id,
        @NotBlank String widgetType,
        @NotBlank String title,
        @NotBlank String metricSource,
        @NotBlank String chartType,
        @Min(0) int positionOrder,
        @Min(1) int colSpan,
        boolean visible,
        String metricKey,
        String objectName,
        String fieldKey,
        String aggregation
) {
}
