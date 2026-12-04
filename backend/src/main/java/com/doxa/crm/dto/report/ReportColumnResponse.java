package com.doxa.crm.dto.report;

import java.util.List;

public record ReportColumnResponse(
        String key,
        String label,
        String fieldType,
        List<String> options
) {
}
