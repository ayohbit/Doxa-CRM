package com.doxa.crm.dto.report;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ReportDefinitionResponse(
        UUID id,
        String name,
        String description,
        String targetObject,
        List<String> selectedFields,
        List<ReportFilterRequest> filters,
        String groupBy,
        String aggregation,
        String aggregateField,
        String chartType,
        Instant createdAt,
        Instant updatedAt
) {
}
