package com.doxa.crm.dto.report;

import java.util.List;

public record ReportSourceResponse(
        String targetObject,
        String label,
        List<ReportColumnResponse> fields
) {
}
